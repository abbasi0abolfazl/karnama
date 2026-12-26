import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
test('owner approved prototype references are complete and byte-identical',()=>{
  for(const [path,sha] of Object.entries({
    'phase2/Karnama-Phase2-Task-Composer-Shortcuts-v6.html':'f0a1a2706ee987f5e4d5e138e045afe7b6b977cc2622b2c922c980c2f9c47c06',
    'phase2-1/Karnama-UIUX-Compact-MobileFirst-v2.html':'70f279f9dbea69af3f94993063ff0bd92511e022927c0f2455c925289ed90646',
    'phase2-1/Karnama-UIUX-Desktop-Visual-v4.html':'61fc33bf9fa257c4a3aec6b8f939f8d544d645dadbf14af82697926edb100325',
    'phase2-1/Karnama-Unified-Task-Calendar-Final-v1.html':'4b181cc25dbc8a0146d6f2d23a1d839a85645db20770272387f7e10be7a41de1',
  })) assert.equal(createHash('sha256').update(readFileSync(new URL('./docs/prototypes/'+path,import.meta.url))).digest('hex'),sha,path);
});
