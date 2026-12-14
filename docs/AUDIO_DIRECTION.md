# CORIUM Howler audio direction

Existing user-created music masters and their current scene mapping are unchanged.
No new music is generated, edited, normalized, replaced, or remixed on disk by this migration.
The runtime preserves the original masters and playback rate 1. A first-party procedural, non-metrical regional percussion/bass tension texture is mixed only during action, with a short fade. It is not an extracted or beat-matched stem.

## Event contract
- Battle positions are projected through the current tactical camera. The listener is
  near the lower center of the viewport. Pan is limited to ±0.7; distance gain
  falls off smoothly, with higher minimum gain for important elite cues.
- UI cues use centered, non-world audio. Skill-book demos use their own 5×5 projection.
- Active skills keep separate cast, release, impact, contact, heal and end events.
  C01 and SA01 use confirmed damage for the impact cue. Delayed/area impacts use
  one zone event, not one sound per victim. Hidden hostile traps keep their
  existing reveal rule. C09 retains its faction/weight-specific steps.
- A voice owns every layer and pending timer. Stop/mute/pause clears them together.
  Budget: 16 voices, 24 simultaneous layers, four work cues and six rank-zero
  voices. Priority 5 = result or future ultimate; 4 = unique skill; 3 =
  important cue; lower priorities are replaceable first.
- Important events lower BGM temporarily with overlap-aware attack/hold/release.
  Command phase uses gain 0.86 and gentle bass reduction; action restores full
  phase gain and adds a bass lift plus a single original tension loop. Changes
  interpolate without replacing the track, altering tempo or resetting seek. The layer is unloaded on fade-out, BGM disable, or suspension.
- Background/lock/rotation/pause cancel battle layers. Existing Howler context
  and music playback IDs are reused on return. Music retains at most two tracks.
- The choreography branch uses 30 original sounds for the 23 active skills,
  four captain orders, weapons and contact reactions. Ready manifest overrides
  retain priority. Until the field audio loads, events keep the existing cue
  bank and its voice limits.

## Field effects on the choreography branch

Run `python3 tools/sound/field_foley.py` from the repository root with NumPy,
SciPy and FFmpeg with libmp3lame installed. The fixed seed controls the noise
and resonance synthesis. The script writes a single mono 32 kHz MP3, updates
the Howler sprite offsets in `sound.js` and refreshes its source ledger hash.
The 85 ms gaps protect adjacent transients. The short game comparison uses
the same sequence of fire, grazing contact, block, heavy skill, Black Comet,
Astra, Monarch and Steelwing. The level trim is calibrated for that sequence.
Actual mixes depend on spatial gain, voice priority and music ducking.

## Add a new Artlist sound
1. Export a short local audio file (prefer MP3 or WAV, up to 8 seconds) to
   `dist/assets/audio/sfx/<lowercase-name>.<ext>`. Do not modify existing BGM files.
2. Record its exact SHA-256, source and actual distribution authorization in
   `design/asset-provenance.json` under a new explicit file entry. An Artlist
   account or generation alone is not proof of distribution rights.
3. Add an asset ID to `dist/assets/audio/sfx-manifest.json`, then map the cue
   and layer. Example only (placeholder hash and record must be replaced):
   
   ```json
   {"schema":1,"assets":{"c01-impact":{"file":"assets/audio/sfx/c01-impact.mp3","sha256":"<actual sha256>","duration":0.7,"rightsRecord":"<actual authorization record>"}},"cues":{"cin/C01/impact":{"main":{"asset":"c01-impact","gain":0.82,"rate":1,"delayMs":0}}}}
   ```
4. Optional tail and accent slots may use separate assets and delays of 0–1500 ms.
   Missing/unloaded overrides use the existing cue recipe, not a stale queued
   effect. The 12-entry custom Howl cache does not evict currently sounding layers.
5. Run npm test, asset audit and real browser QA. Release packaging validates
   paths, references, SHA-256, size and registered rights. PUBLIC is not promoted
   by a BETA change.

Cue namespaces: cin/C01..C09, FU01..FU02, FB01..FB02, FA01..FA02,
SU01..SU02, SB01..SB02, SA01..SA02, FM01..FM02 and SM01..SM02 use /cast, /release, /impact,
/contact, /heal, /end. For C09 specific variants use cin/C09/union/heavy,
etc., with cin/C09/release as the general override. Existing passive/<id>,
weapon/<type>, guard/<type> and simple cue names also accept overrides.
The empty initial manifest intentionally ships no replacement sound files.

Browser WebAudio supports the existing limiter, stereo and BGM EQ.
HTML5 fallback has reduced spatial/EQ capability. Physical iPhone Safari
background interruption, listening quality and performance still require device testing.
