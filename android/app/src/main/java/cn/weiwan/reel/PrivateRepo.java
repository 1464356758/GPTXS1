package cn.weiwan.reel;

import android.util.Base64;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

// User-initiated immutable backups. No credentials, other app settings or external URLs in files.
final class PrivateRepo {
    private static final String DIR="/contents/ReelStories/backups";
    private static final int MAX=12*1024*1024;
    private static final String FILE="[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}-[0-9]{2}-[0-9]{2}Z-[a-f0-9]{12}\\.json\\.gz";
    private final Api api;
    PrivateRepo(Api a){api=a;}
    private static byte[] read(InputStream src,int limit)throws Exception{
        try(InputStream in=src;ByteArrayOutputStream out=new ByteArrayOutputStream()){
            int n;byte[] buf=new byte[16384];
            while((n=in.read(buf))!=-1){
                if(out.size()+n>limit)throw new Api.Problem("超过整库备份上限，请在作品详情中导出单篇存档");
                out.write(buf,0,n);
            }
            return out.toByteArray();
        }
    }
    private byte[] request(String id,String url,String token,JSONObject put,boolean raw,boolean list)throws Exception{
        HttpsURLConnection c=api.connect(id,url);
        try{
            c.setRequestProperty("Authorization","Bearer "+token);
            c.setRequestProperty("Accept",raw?"application/vnd.github.raw+json":"application/vnd.github+json");
            if(put!=null){
                c.setRequestMethod("PUT");c.setRequestProperty("Content-Type","application/json; charset=utf-8");
                byte[] bytes=put.toString().getBytes(StandardCharsets.UTF_8);
                c.setDoOutput(true);c.setFixedLengthStreamingMode(bytes.length);
                try(OutputStream out=c.getOutputStream()){out.write(bytes);}
            }
            int code=c.getResponseCode();
            if(code==404&&list)return "[]".getBytes(StandardCharsets.UTF_8);
            if(code==401||code==403||code==404)throw new Api.Problem("GitHub "+code+"，请核对私库名称、令牌有效期与 Contents 权限");
            if(code<200||code>=300)throw new Api.Problem("GitHub "+code+"。请检查分支保护或稍后查看备份列表");
            return read(c.getInputStream(),raw?MAX+65536:3*1024*1024);
        }finally{api.pending.remove(id);c.disconnect();}
    }
    JSONObject execute(String id,String op,JSONObject data)throws Exception{
        String repo=data.getString("repo"),token=api.vault.get("git");
        if(!repo.matches("[a-zA-Z0-9-]{1,39}/[a-zA-Z0-9_.-]{1,100}")||repo.endsWith("/.")||repo.endsWith("/.."))throw new Api.Problem("仓库格式应为 用户名/仓库名");
        if(token.isEmpty())throw new Api.Problem("请先配置 GitHub 令牌");
        String base="https://api.github.com/repos/"+repo;
        JSONObject meta=new JSONObject(Api.decodeText(request(id,base,token,null,false,false)));
        if(!repo.equalsIgnoreCase(meta.optString("full_name"))||!meta.optBoolean("private",false)||!"private".equals(meta.optString("visibility")))
            throw new Api.Problem("仅允许使用已核实的私有仓库。未发送任何故事。");
        if("git-verify".equals(op))return Api.message("已确认私有仓库 "+repo+"。写入权限在首次备份时验证。");
        if("git-push".equals(op)){
            String text=data.getString("text");
            for(String provider:new String[]{"deep","ark","git"}){
                String key=api.vault.get(provider);
                if(!key.isEmpty()&&text.contains(key))throw new Api.Problem("作品中含密钥，已停止备份");
            }
            byte[] bytes=text.getBytes(StandardCharsets.UTF_8);
            if(bytes.length>MAX||!text.startsWith("{\"schema\":\"reel-books-v1\",\"rounds\":["))throw new Api.Problem("整库格式有误或超过 12 MB");
            ByteArrayOutputStream buffer=new ByteArrayOutputStream();
            try(GZIPOutputStream zipped=new GZIPOutputStream(buffer)){zipped.write(bytes);}
            SimpleDateFormat f=new SimpleDateFormat("yyyy-MM-dd'T'HH-mm-ss'Z'",Locale.US);f.setTimeZone(TimeZone.getTimeZone("UTC"));
            String name=f.format(new Date())+"-"+UUID.randomUUID().toString().substring(24)+".json.gz";
            JSONObject put=new JSONObject().put("message","保存放映室故事库快照").put("content",Base64.encodeToString(buffer.toByteArray(),Base64.NO_WRAP));
            JSONObject result=new JSONObject(Api.decodeText(request(id,base+DIR+"/"+name,token,put,false,false)));
            if(!name.equals(result.getJSONObject("content").optString("name")))throw new Api.Problem("尚未确认备份结果，请先查看远端记录");
            return Api.message("已备份到 "+repo+" 的 ReelStories/backups。").put("files",new JSONArray().put(name));
        }
        if("git-list".equals(op)){
            JSONArray arr=new JSONArray(Api.decodeText(request(id,base+DIR,token,null,false,true)));
            List<String> names=new ArrayList<>();
            for(int i=0;i<arr.length();i++){
                JSONObject row=arr.getJSONObject(i);
                String name=row.optString("name");
                if("file".equals(row.optString("type"))&&name.matches(FILE))names.add(name);
            }
            Collections.sort(names,Collections.reverseOrder());
            return Api.message(names.isEmpty()?"未找到快照，请检查权限或先备份。":"找到 "+names.size()+" 个备份，显示最近 40 个。")
                .put("files",new JSONArray(names.subList(0,Math.min(names.size(),40))));
        }
        if("git-pull".equals(op)){
            String name=data.getString("file");
            if(!name.matches(FILE))throw new Api.Problem("请重新选择有效的备份");
            byte[] bytes=request(id,base+DIR+"/"+name,token,null,true,false);
            String text=Api.decodeText(read(new GZIPInputStream(new ByteArrayInputStream(bytes)),MAX));
            if(text.contains(token))throw new Api.Problem("文件含敏感信息，已拒绝");
            return new JSONObject().put("text",text);
        }
        throw new Api.Problem("未授权的备份操作");
    }
}
