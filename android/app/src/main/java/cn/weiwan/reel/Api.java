package cn.weiwan.reel;

import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import javax.net.ssl.HttpsURLConnection;

final class Api {
    static final String DEEP="https://api.deepseek.com";
    static final String TASKS="https://ark.cn-beijing.volces.com/api/v3/contents/generations/tasks";
    static final String TREND="https://okdata.online/zh/tools/hot-search/douyin/videos-high-like/";
    final Vault vault;
    final ConcurrentHashMap<String,HttpsURLConnection> pending=new ConcurrentHashMap<>();
    final Set<String> cancelled=Collections.newSetFromMap(new ConcurrentHashMap<String,Boolean>());
    static class Problem extends Exception {Problem(String m){super(m);}}
    Api(Vault v){vault=v;}
    void stop(String key){cancelled.add(key);HttpsURLConnection h=pending.remove(key);if(h!=null)h.disconnect();}
    static JSONObject message(String s)throws Exception{return new JSONObject().put("message",s);}
    private void verify(String id)throws Problem{if(!id.matches("[-a-zA-Z0-9_]{5,140}"))throw new Problem("视频任务编号格式不对");}
    private static String read(InputStream stream,int max)throws IOException,Problem{
        if(stream==null)return "";
        try(InputStream in=stream;ByteArrayOutputStream mem=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;
            while((n=in.read(buf))!=-1){if(mem.size()+n>max)throw new Problem("服务返回内容过大");mem.write(buf,0,n);}
            return decodeText(mem.toByteArray());
        }
    }
    static String decodeText(byte[] bytes)throws Problem{
        try{
            String value=StandardCharsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(bytes)).toString();
            if(value.startsWith("\uFEFF"))value=value.substring(1);
            if(value.indexOf('\uFFFD')>=0)throw new Problem("服务返回损坏的文字。已停止，之前的稿件未改动");
            return value;
        }catch(java.nio.charset.CharacterCodingException bad){
            throw new Problem("服务返回的文字不是完整 UTF-8。请检查网络，已保留进度");
        }
    }
    private static String http(int code,String body){
        String hint;
        switch(code){
          case 400:hint="请核对模型 ID、提示词、画幅或图片参数";break;
          case 401:hint="密钥未通过验证，检查提供方和密钥";break;
          case 402:hint="账户余额不足";break;
          case 403:hint="当前账号未开通这项权限，请检查模型授权";break;
          case 404:hint="模型、接入点或任务不存在，任务也可能已过期";break;
          case 413:hint="图片或请求过大";break;
          case 429:hint="请求过快或配额不足，请稍后再继续";break;
          default:hint=code>=500?"服务暂时繁忙。先检查记录，再从断点继续":"服务未接受请求，请核对参数";
        }
        String extra="";
        try{
            JSONObject e=new JSONObject(body).optJSONObject("error");
            if(e!=null){String s=e.optString("code");if(s.matches("[A-Za-z0-9._]{1,70}"))extra=" · "+s;}
        }catch(Exception ignored){}
        return "HTTP "+code+" · "+hint+extra;
    }
    HttpsURLConnection connect(String key,String url)throws Exception{
        HttpsURLConnection h=(HttpsURLConnection)new URL(url).openConnection();
        h.setInstanceFollowRedirects(false);h.setUseCaches(false);h.setConnectTimeout(18000);
        h.setReadTimeout(175000);h.setRequestProperty("Accept-Encoding","identity");
        h.setRequestProperty("User-Agent","ReelStudioAndroid/4.0");
        pending.put(key,h);if(cancelled.contains(key))throw new Problem("已停止");
        return h;
    }
    private String wire(String key,String url,String provider,JSONObject body)throws Exception{
        HttpsURLConnection h=connect(key,url);
        try{
            if(provider!=null){
                String token=vault.get(provider);if(token.isEmpty())throw new Problem("请先配置对应平台的密钥");
                h.setRequestProperty("Authorization","Bearer "+token);h.setRequestProperty("Accept","application/json");
            }else h.setReadTimeout(18000);
            if(body!=null){
                byte[] raw=body.toString().getBytes(StandardCharsets.UTF_8);
                if(raw.length>14*1024*1024)throw new Problem("内容过大，请减少参考图");
                h.setRequestMethod("POST");h.setDoOutput(true);h.setFixedLengthStreamingMode(raw.length);
                h.setRequestProperty("Content-Type","application/json; charset=utf-8");
                try(OutputStream out=h.getOutputStream()){out.write(raw);}
            }
            int code=h.getResponseCode();
            if(code<200||code>=300)throw new Problem(http(code,read(h.getErrorStream(),131072)));
            String result=read(h.getInputStream(),4194304);
            if(provider!=null){String secret=vault.get(provider);if(!secret.isEmpty()&&result.contains(secret))throw new Problem("响应含敏感内容，已丢弃");}
            return result;
        }finally{pending.remove(key);h.disconnect();}
    }
    private JSONObject task(String key,String id)throws Exception{
        verify(id);JSONObject r=new JSONObject(wire(key,TASKS+"/"+id,"ark",null));
        if(!id.equals(r.optString("id")))throw new Problem("返回的视频任务编号不匹配");
        return r;
    }
    JSONObject execute(String key,String op,JSONObject body)throws Exception{
        if("topics".equals(op)||"comments".equals(op)){
            boolean topics="topics".equals(op);
            String id=body.optString("topic");
            if(!topics&&!id.matches("[1-9][0-9]{0,10}"))throw new Problem("无效话题");
            String path=topics?"topics/hot.json":"replies/show.json?topic_id="+id;
            JSONArray list=new JSONArray(wire(key,"https://www.v2ex.com/api/"+path,null,null));
            JSONArray rows=new JSONArray();
            for(int i=0;i<list.length()&&rows.length()<18;i++){
                JSONObject item=list.optJSONObject(i);if(item==null)continue;
                String value=item.optString(topics?"title":"content","").trim();
                long post=item.optLong("id",0);
                if(post<=0||value.length()<(topics?4:9)||value.length()>(topics?120:230))continue;
                if(value.contains("@")||value.contains("://")||value.matches("(?s).*\\d{7,}.*"))continue;
                rows.put(new JSONObject().put("id",String.valueOf(post)).put(topics?"title":"text",value));
            }
            return new JSONObject().put(op,rows);
        }
        if("feed".equals(op))return new JSONObject().put("html",wire(key,TREND,null,null));
        if("test".equals(op)){
            boolean deep="deep".equals(body.getString("provider"));
            JSONObject r=new JSONObject(wire(key,deep?DEEP+"/models":TASKS+"?page_size=1",deep?"deep":"ark",null));
            if(deep&&r.optJSONArray("data")==null)throw new Problem("模型列表不可用");
            return message(deep?"DeepSeek 验证通过，已读取模型列表":"方舟视频任务查询成功，未创建视频");
        }
        if("chat".equals(op)){
            if(!body.getString("model").matches("deepseek-(flash|v4-pro)")||body.getInt("max_tokens")>8192)throw new Problem("模型配置无效");
            return new JSONObject(wire(key,DEEP+"/chat/completions","deep",body));
        }
        if("create".equals(op)){
            if(!body.getString("model").matches("(ep-|doubao-seedance-)[a-zA-Z0-9._-]{2,85}")||body.getInt("duration")<4||body.getInt("duration")>30||body.has("callback_url"))throw new Problem("请核对方舟的模型和时长");
            JSONObject r=new JSONObject(wire(key,TASKS,"ark",body));String id=r.getString("id");verify(id);
            return new JSONObject().put("id",id);
        }
        if("poll".equals(op)){
            JSONObject raw=task(key,body.getString("id"));
            JSONObject r=new JSONObject().put("id",raw.getString("id")).put("status",raw.getString("status"));
            JSONObject e=raw.optJSONObject("error");
            if(e!=null){
                String code=e.optString("code","");
                r.put("problem","请到方舟控制台核对失败原因 "+(code.matches("[A-Za-z0-9._]{1,70}")?code:""));
            }
            return r;
        }
        throw new Problem("未知操作");
    }
    void download(String key,String id,OutputStream out)throws Exception{
        JSONObject r=task(key,id);
        if(!"succeeded".equals(r.optString("status")))throw new Problem("此任务还没有成功结果");
        String signed=r.getJSONObject("content").getString("video_url");
        URL u=new URL(signed);
        if(!"https".equals(u.getProtocol())||u.getUserInfo()!=null||u.getHost().isEmpty())throw new Problem("下载地址不正确");
        // Only the URL from the authenticated response above. No API credentials to storage.
        HttpsURLConnection h=connect(key,signed);
        try{
            if(h.getResponseCode()!=200)throw new Problem("视频无法下载，链接可能已过期。请在方舟控制台核对");
            try(InputStream in=h.getInputStream()){
                byte[] buf=new byte[65536];long n=0,expected=h.getContentLengthLong();int count;
                while((count=in.read(buf))!=-1){
                    n+=count;if(n>1024L*1024*1024)throw new Problem("视频超过 1 GB");
                    out.write(buf,0,count);
                }
                if(n<64||(expected>=0&&expected!=n))throw new Problem("视频未完整下载，请重试");
            }
        }finally{pending.remove(key);h.disconnect();}
    }
}
