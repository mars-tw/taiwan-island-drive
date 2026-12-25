import { speakNative,stopNativeSpeech } from '../../shared/native.js';
/** Native uses installed offline voices; identical instructions remain on screen. */
export class ChildVoice {
 constructor(){this.enabled=true;this.unlocked=false;this.last='';this.lastTime=0;}
 unlock(){this.unlocked=true;}
 /** clip：手機唸不出來時改放哪一段教練錄音。 */
 say(text,key,force=false,clip){if(!this.enabled||!this.unlocked)return;if(key===this.last)return;const now=performance.now();if(!force&&now-this.lastTime<6000)return;this.last=key;this.lastTime=now;void speakNative(text,{rate:.8,pitch:1.06,chime:false,clip});}
 /** 休息回來，把現在該做的事再唸一次。 */
 again(){this.last='';this.lastTime=-6000;}
 stop(){void stopNativeSpeech();}
 toggle(){this.enabled=!this.enabled;if(!this.enabled)this.stop();return !this.enabled;}
}
