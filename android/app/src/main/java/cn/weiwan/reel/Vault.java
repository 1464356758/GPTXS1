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
    static boolean provider(String p){return "deep".equals(p)||"ark".equals(p);}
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
    synchronized String get(String p){
        if(!provider(p))return "";
        if(cache.containsKey(p))return cache.get(p);
        String data=store.getString(p,"");
        if(!data.isEmpty())try{
            String[] a=data.split("\\.");
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(a[0],2)));
            c.updateAAD(p.getBytes(StandardCharsets.UTF_8));
            String text=new String(c.doFinal(Base64.decode(a[1],2)),StandardCharsets.UTF_8);
            cache.put(p,text);return text;
        }catch(Exception ignored){}
        return "";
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
            if(!store.edit().putString(p,data).commit())throw new IllegalStateException();
        }
        if(v.isEmpty())cache.remove(p);else cache.put(p,v);
    }
    synchronized void end(){cache.clear();}
}
