package cn.weiwan.reel;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;

final class Vault {
    private final SharedPreferences store;
    private final HashMap<String,String> cache=new HashMap<>();
    private static final String NAME="reel-provider-v1";
    Vault(Context ctx){ store=ctx.getSharedPreferences("keys",Context.MODE_PRIVATE); }
    static boolean provider(String p){return "deep".equals(p)||"ark".equals(p)||"git".equals(p);}
    private SecretKey key() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if(ks.containsAlias(NAME))return (SecretKey)ks.getKey(NAME,null);
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(NAME,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return gen.generateKey();
    }
    private String decode(String p,String data) throws Exception {
        String[] a=data.split("\\.");
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(a[0],2)));
        c.updateAAD(p.getBytes(StandardCharsets.UTF_8));
        return new String(c.doFinal(Base64.decode(a[1],2)),StandardCharsets.UTF_8);
    }
    synchronized String get(String p){
        if(!provider(p))return "";
        if(cache.containsKey(p))return cache.get(p);
        String data=store.getString(p,"");
        if(!data.isEmpty())try{
            String val=decode(p,data);cache.put(p,val);return val;
        }catch(Exception ignored){}
        return "";
    }
    synchronized String state(String p){
        if(!provider(p))return "未配置";
        String v=get(p);
        if(v.isEmpty())return store.contains(p)?"本机密钥无法解密，请重新保存":"未配置";
        String tail=v.length()>=12?" · 尾号 "+v.substring(v.length()-4):"";
        return (store.contains(p)?"本机已加密保存":"仅本次使用")+tail;
    }
    synchronized void set(String p,String v,boolean persist) throws Exception {
        if(!provider(p))throw new IllegalArgumentException();
        if(!persist||v.isEmpty()){
            if(!store.edit().remove(p).commit())throw new IllegalStateException();
        }else{
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE,key());
            c.updateAAD(p.getBytes(StandardCharsets.UTF_8));
            String data=Base64.encodeToString(c.getIV(),2)+"."+Base64.encodeToString(c.doFinal(v.getBytes(StandardCharsets.UTF_8)),2);
            if(!v.equals(decode(p,data)))throw new IllegalStateException();
            if(!store.edit().putString(p,data).commit())throw new IllegalStateException();
            if(!v.equals(decode(p,store.getString(p,""))))throw new IllegalStateException();
        }
        if(v.isEmpty())cache.remove(p);else cache.put(p,v);
    }
    synchronized void end(){cache.clear();}
}
