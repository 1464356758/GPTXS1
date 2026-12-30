package cn.weiwan.reel;

import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.DocumentsContract;
import android.text.InputType;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.JSONObject;
import java.io.*;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
    private static final String BASE="https://appassets.androidplatform.net/";
    private static final String PAGE=BASE+"index.html";
    private WebView web;
    private Vault vault;
    private Api api;
    private final ExecutorService pool=Executors.newFixedThreadPool(3);
    private ValueCallback<Uri[]> picker;
    private String saving,operation;
    private JSONObject payload;
    private String shared;
    private boolean loaded=false;
    private long lastBack;
    private static final int READ=31,WRITE=32;

    @Override @SuppressLint("SetJavaScriptEnabled")
    public void onCreate(Bundle state){
        super.onCreate(state);
        vault=new Vault(this);api=new Api(vault);
        FrameLayout root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(14,23,29));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,ins)->{
                android.graphics.Insets i=ins.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);return WindowInsets.CONSUMED;
            });
        }
        web=new WebView(this);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        WebView.setWebContentsDebuggingEnabled(false);
        web.setBackgroundColor(Color.rgb(14,23,29));
        WebSettings cfg=web.getSettings();
        cfg.setJavaScriptEnabled(true);cfg.setDomStorageEnabled(true);
        cfg.setAllowFileAccess(false);cfg.setAllowContentAccess(false);
        cfg.setAllowFileAccessFromFileURLs(false);cfg.setAllowUniversalAccessFromFileURLs(false);
        cfg.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        cfg.setJavaScriptCanOpenWindowsAutomatically(false);cfg.setSupportMultipleWindows(false);
        cfg.setCacheMode(WebSettings.LOAD_NO_CACHE);cfg.setGeolocationEnabled(false);
        CookieManager.getInstance().setAcceptCookie(false);
        web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                String url=req.getUrl().toString();
                if("GET".equals(req.getMethod())&&(PAGE.equals(url)||(BASE+"room.js").equals(url)||(BASE+"design.css").equals(url))){
                    String path=url.substring(BASE.length());
                    try{return new WebResourceResponse(path.endsWith(".js")?"application/javascript":path.endsWith(".css")?"text/css":"text/html","UTF-8",getAssets().open(path));}
                    catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView v,String url){if(PAGE.equals(url)){loaded=true;sendShare();}}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams f){
                if(picker!=null)picker.onReceiveValue(null);
                picker=cb;
                Intent open=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                boolean image=false;for(String type:f.getAcceptTypes())if(type.contains("image/"))image=true;
                open.setType(image?"image/*":"*/*");
                open.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,f.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(open,READ);}
                catch(Exception e){picker=null;cb.onReceiveValue(null);toast("没有可用的系统文件选择器");}
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(),"Reel");
        takeIntent(getIntent());web.loadUrl(PAGE);
    }
    @Override protected void onNewIntent(Intent i){super.onNewIntent(i);takeIntent(i);}
    private void takeIntent(Intent i){
        if(i!=null&&Intent.ACTION_SEND.equals(i.getAction())&&"text/plain".equals(i.getType())){
            String s=i.getStringExtra(Intent.EXTRA_TEXT);
            if(s!=null&&!s.trim().isEmpty()){shared=s.substring(0,Math.min(1200,s.length()));sendShare();}
        }
    }
    private void sendShare(){if(loaded&&shared!=null){web.evaluateJavascript("window.incomingShare("+JSONObject.quote(shared)+")",null);shared=null;}}
    private void toast(String text){Toast.makeText(this,text,Toast.LENGTH_SHORT).show();}
    private void reply(String id,JSONObject out){
        if(!id.matches("[0-9]{1,12}"))return;
        final String s="window.receiveNative("+JSONObject.quote(id)+","+out.toString().replace("\u2028","\\u2028").replace("\u2029","\\u2029")+")";
        runOnUiThread(()->{if(!isDestroyed()&&web!=null&&PAGE.equals(web.getUrl()))web.evaluateJavascript(s,null);});
    }
    private void fail(String key,String reason){try{reply(key,new JSONObject().put("error",reason));}catch(Exception ignored){}}
    private void done(String key,String msg){try{reply(key,Api.message(msg));}catch(Exception ignored){}}
    private void showKey(String id,String who){
        if(!Vault.provider(who)){fail(id,"模型选择有误");return;}
        LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
        int pad=(int)(22*getResources().getDisplayMetrics().density);
        layout.setPadding(pad,pad/2,pad,0);
        EditText box=new EditText(this);box.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        box.setSingleLine(true);box.setHint("git".equals(who)?"GitHub 细粒度令牌":"API Key");box.setSaveEnabled(false);
        box.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        box.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        CheckBox reveal=new CheckBox(this);reveal.setText("临时显示输入内容");
        reveal.setOnCheckedChangeListener((v,on)->{
            int end=box.getSelectionEnd();
            box.setTransformationMethod(on?null:android.text.method.PasswordTransformationMethod.getInstance());
            box.setSelection(Math.max(0,Math.min(end,box.length())));
        });
        CheckBox once=new CheckBox(this);once.setText("仅本次使用，移除已保存的密钥");
        layout.addView(box);layout.addView(reveal);layout.addView(once);
        String title="git".equals(who)?"GitHub 私库令牌":"deep".equals(who)?"DeepSeek 密钥":"火山方舟 API Key";
        AlertDialog d=new AlertDialog.Builder(this).setTitle(title)
           .setMessage(vault.state(who)+"。默认加密保存在本机，重开应用可继续使用。只需更换时重新填写。").setView(layout)
           .setPositiveButton("确认",null).setNegativeButton("取消",(dialog,w)->done(id,"没有更改"))
           .setOnCancelListener(dialog->done(id,"没有更改")).create();
        d.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);d.show();
        d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String key=box.getText().toString().replace("\u200b","").replace("\ufeff","").trim().replaceFirst("(?i)^Bearer\\s+","");
            if(!key.matches("[!-~]{12,256}")){box.setError("请核对 API Key");return;}
            try{vault.set(who,key,!once.isChecked());box.setText("");d.dismiss();done(id,vault.state(who));}
            catch(Exception e){box.setError("密钥加密或回读失败，请检查锁屏设置或选仅本次使用");}
        });
    }
    private void openLink(String raw)throws Exception{
        Uri u=Uri.parse(raw);String h=u.getHost();
        if(!"https".equals(u.getScheme())||u.getUserInfo()!=null||u.getPort()!=-1||
          !Arrays.asList("douyin.com","www.douyin.com","v.douyin.com","m.douyin.com","news.cctv.com","www.thepaper.cn","www.gutenberg.org","zh.wikisource.org","www.v2ex.com","www.newrank.cn","www.sohu.com","jinan.dzwww.com","okdata.online").contains(h))throw new IllegalArgumentException();
        startActivity(new Intent(Intent.ACTION_VIEW,u).addCategory(Intent.CATEGORY_BROWSABLE));
    }
    private void pickSave(String id,String op,JSONObject data){
        if(saving!=null){fail(id,"请完成上一份文件的保存");return;}
        saving=id;operation=op;payload=data;
        String mime="videoSave".equals(op)?"video/mp4":data.optString("type","text/plain");
        if(!Arrays.asList("video/mp4","text/plain","application/json","text/csv").contains(mime))mime="text/plain";
        String name=data.optString("name","文档.txt").replaceAll("[^\\p{L}\\p{N}._\\-]","_");
        try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime).putExtra(Intent.EXTRA_TITLE,name),WRITE);}
        catch(Exception e){fail(id,"未能打开保存窗口");saving=null;payload=null;}
    }
    private void uiCall(String id,String op,JSONObject data){
        try{
            if(isFinishing()||isDestroyed())return;
            switch(op){
                case "key":showKey(id,data.getString("provider"));return;
                case "remove":vault.set(data.getString("provider"),"",false);done(id,"已移除");return;
                case "open":openLink(data.getString("url"));done(id,"已打开");return;
                case "copy":
                    getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("动画交接",data.getString("text")));
                    done(id,"已复制");return;
                case "videoSave":case "save":pickSave(id,op,data);return;
                default:fail(id,"不支持的操作");
            }
        }catch(Exception e){fail(id,"操作未完成。请核对系统权限或改用导出文件。");}
    }
    private final class Bridge{
        @JavascriptInterface public String keyState(String p){return vault.state(p);}
        @JavascriptInterface public boolean has(String provider){return !vault.get(provider).isEmpty();}
        @JavascriptInterface public void working(boolean on){runOnUiThread(()->{if(web!=null)web.setKeepScreenOn(on);});}
        @JavascriptInterface public void stop(String id){api.stop(id);}
        @JavascriptInterface public void call(String id,String op,String body){
            if(id==null||!id.matches("\\d{1,12}")||op==null||body==null)return;
            if(body.length()>14*1024*1024){fail(id,"请求内容过大");return;}
            pool.execute(()->{
                try{
                   JSONObject data=new JSONObject(body);
                   if(Arrays.asList("key","remove","copy","save","open","videoSave").contains(op)){
                       runOnUiThread(()->uiCall(id,op,data));return;
                   }
                   reply(id,op.startsWith("git-")?new PrivateRepo(api).execute(id,op,data):api.execute(id,op,data));
                }catch(Api.Problem e){fail(id,e.getMessage());}
                catch(SocketTimeoutException e){fail(id,"请求超时，已提交的请求可能计费。请核对状态。");}
                catch(IOException e){fail(id,"网络连接失败。确认网络可用后可继续。");}
                catch(Exception e){fail(id,"未收到有效响应，请核对服务权限和任务状态");}
                finally{api.cancelled.remove(id);}
            });
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==READ&&picker!=null){
            List<Uri> list=new ArrayList<>();
            if(result==RESULT_OK&&data!=null){
                ClipData clip=data.getClipData();
                if(clip!=null){for(int i=0;i<clip.getItemCount()&&i<11;i++)list.add(clip.getItemAt(i).getUri());}
                else if(data.getData()!=null)list.add(data.getData());
            }
            list.removeIf(u->u==null||!"content".equals(u.getScheme()));
            ValueCallback<Uri[]> cb=picker;picker=null;cb.onReceiveValue(list.isEmpty()?null:list.toArray(new Uri[0]));
        }
        if(code==WRITE&&saving!=null){
            final String key=saving,op=operation;final JSONObject obj=payload;saving=null;payload=null;
            final Uri uri=data==null?null:data.getData();
            if(result!=RESULT_OK||uri==null||!"content".equals(uri.getScheme())){done(key,"已取消保存");return;}
            if("videoSave".equals(op))toast("正在下载视频，请保持应用打开");
            pool.execute(()->{
                try{
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        if(out==null)throw new IOException();
                        if("videoSave".equals(op))api.download(key,obj.getString("id"),out);
                        else out.write(obj.getString("text").getBytes(StandardCharsets.UTF_8));
                    }
                    done(key,"已保存到所选位置");
                }catch(Exception e){
                    fail(key,e instanceof Api.Problem?e.getMessage():"未能写入完整文件，请检查网络和磁盘空间");
                }
            });
        }
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("window.handleBack && window.handleBack()",value->{
            if(!"true".equals(value)){
                long now=SystemClock.elapsedRealtime();
                if(now-lastBack<2200)finish();else{lastBack=now;toast("再按一次返回键退出");}
            }
        });
    }
    @Override protected void onPause(){web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();web.onResume();}
    @Override protected void onDestroy(){
        for(String key:api.pending.keySet())api.stop(key);
        pool.shutdownNow();vault.end();
        web.removeJavascriptInterface("Reel");web.destroy();web=null;
        super.onDestroy();
    }
}
