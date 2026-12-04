# Sound

How sound leads, punctuates and undercuts the picture. In a code film the mix comes from the same cues as the picture, so every spell here is a cue time shared by both.

### J-cut
*aka* pre-lap, sound bridge (incoming)
The next shot's sound starts before its picture.
- **Say:** "J-cut the alarm: we hear it half a beat before we cut to the server room."
- **Cast:** pulling the audience into the next scene, or making a cut feel motivated. **Skip:** a smash cut, where the jolt should be simultaneous.
- **Ours:** start the next beat's SFX 0.25–0.5 s before its picture cue.
- **Source:** https://www.adobe.com/creativecloud/video/discover/j-cut-and-l-cut.

### L-cut
*aka* sound overlap, sound bridge (outgoing)
The previous shot's sound carries over the next picture.
- **Say:** "L-cut her sigh over the shot of the empty chair."
- **Cast:** letting a reaction or line land while we see its consequence. **Skip:** a clean break between scenes.
- **Ours:** let the outgoing SFX tail run 0.3–0.8 s past the cut.
- **Source:** https://www.adobe.com/creativecloud/video/discover/j-cut-and-l-cut.

### Sting
*aka* stinger, musical sting
A short musical phrase that punctuates a moment.
- **Say:** "Add a sting on the reveal: a three-note brass hit."
- **Cast:** reveals, entrances and title cards. **Skip:** every beat; stings lose meaning when overused.
- **Ours:** a 0.3–0.8 s cue in `build-audio.mjs` at the reveal frame.
- **Source:** https://en.wikipedia.org/wiki/Sting_(musical_phrase).

### Mickey-mousing
*aka* mickey mousing, synchronous scoring
Music that imitates every on-screen movement exactly (a slide whistle as she falls).
- **Say:** "Mickey-mouse the tiptoe: one plucked note per step."
- **Cast:** a cartoon-comedy register or an iykyk nod to old cartoons. **Skip:** the whole film; it gets exhausting fast. Use it for one gag.
- **Ours:** one plucked note per footstep cue time.
- **Source:** https://en.wikipedia.org/wiki/Mickey_Mousing.

### Hit point
*aka* sync point, the hit
A frame where the music or a sound effect is deliberately aligned to the picture.
- **Say:** "Make the stamp landing a hit point; the drum hit and the frame must match."
- **Cast:** impacts, cuts and reveals. **Skip:** loose atmosphere; not everything needs to sync.
- **Ours:** onset within ±40 ms of its frame, the delivery bar in motion-film.
- **Source:** Film scoring usage; motion-film's sound reference.

### Musical button
*aka* the button, the stinger ending, the tag
A final short note or chord that ends a piece or scene and tells the audience it's over.
- **Say:** "End on a musical button: one bright chord on the last frame of the end card."
- **Cast:** the last second of the film. **Skip:** ending on a fade if the joke wants a clean finish.
- **Ours:** a single chord on the final cue, with silence after.
- **Source:** Film and TV scoring usage.

### Room tone
*aka* ambience, presence, air
The quiet background sound of a space that keeps silence from sounding dead.
- **Say:** "Lay room tone under the quiet beat so it doesn't sound like a dropout."
- **Cast:** any near-silent moment. **Skip:** a true cut to dead silence for effect.
- **Ours:** a very quiet office hum at −40 LUFS under the calm scenes.
- **Source:** https://en.wikipedia.org/wiki/Room_tone.

### Dropout
*aka* music drop, cut to silence, drop-out
Suddenly cutting the music (or all sound) so the next moment lands in silence.
- **Say:** "Drop the music out on the reveal, let the room tone carry it, then bring the beat back."
- **Cast:** the turn or the payoff; silence makes it louder. **Skip:** more than once or twice in 40 s.
- **Ours:** zero the music bus at the cue, keep room tone, and hide the cut with a flash if needed.
- **Source:** Murch on near-silence (https://www.npr.org/transcripts/4994411).

### Diegetic sound
*aka* source sound (diegetic) vs score (non-diegetic)
Diegetic sound exists in the story's world; non-diegetic (score, narration) doesn't.
- **Say:** "Make the music diegetic: it's coming from her laptop, and stops when she slams it shut."
- **Cast:** a gag where the score turns out to be in the scene. **Skip:** when the distinction doesn't serve a joke.
- **Ours:** the music bus ducks and goes lo-fi when the puppet closes the laptop.
- **Source:** https://en.wikipedia.org/wiki/Diegesis.

### Foley
*aka* foley, sound effects of performance
Everyday sounds performed to match on-screen action: footsteps, cloth, paper.
- **Say:** "Add foley: paper rustle on the card flip, a soft tap on each key."
- **Cast:** small physical actions that feel dead without sound. **Skip:** a sound for every tiny motion; choose the ones that matter.
- **Ours:** short files from the shared SFX library on prop cues.
- **Source:** https://en.wikipedia.org/wiki/Foley_(filmmaking).

### Ducking
*aka* sidechain, dipping
Lowering music automatically under dialogue or a key sound effect.
- **Say:** "Duck the music 6 dB under the stamp hit."
- **Cast:** important sounds or voice that compete with music. **Skip:** when the music is the point.
- **Ours:** a gain envelope on the music bus at each important cue.
- **Source:** https://en.wikipedia.org/wiki/Ducking.

### Riser
*aka* uplifter, build
A rising sound (noise sweep, pitch rise) that builds tension into a moment.
- **Say:** "Riser over the last two bars into the reveal, cut dead on the hit."
- **Cast:** a build to a peak. **Skip:** anything with no payoff at the end of the rise.
- **Ours:** a riser that ends on the peak cue, then a dropout.
- **Source:** Music production and trailer usage; motion-film's sound reference.

### Whoosh
*aka* swish, swoosh, pass-by
A short air sound that sells fast motion or a transition.
- **Say:** "Whoosh on the whip pan, peaking at the cut."
- **Cast:** whips, crash zooms and fast entrances. **Skip:** every move; motion is louder with fewer whooshes.
- **Ours:** align the whoosh's peak to the transition's fastest frame.
- **Source:** Sound design usage.

### Off-screen sound
*aka* offscreen sound, sound gag
A sound whose source we don't see, letting the audience imagine the cause.
- **Say:** "Off-screen crash, then cut to her reaction; never show what fell."
- **Cast:** a gag that's funnier imagined than shown. **Skip:** when the audience would be confused.
- **Ours:** an SFX cue with only a camera kick and a puppet flinch.
- **Source:** Jacques Tati's sound gags; Noël Burch on off-screen space.

### Leitmotif
*aka* theme, character theme
A short musical idea tied to a character or idea that returns.
- **Say:** "Give her a three-note motif and play it whenever she enters."
- **Cast:** a series, so a character's motif becomes a callback. **Skip:** a single short piece with no time for it to return.
- **Ours:** a fixed three-note phrase at each entrance cue.
- **Source:** https://en.wikipedia.org/wiki/Leitmotif.

### Counterpoint
*aka* contrapuntal sound, ironic scoring, playing against picture
Sound that contrasts with the picture's mood for irony or comedy.
- **Say:** "Play gentle lullaby music over the server fire."
- **Cast:** comic irony. **Skip:** when the audience needs to feel the scene's actual mood.
- **Ours:** a calm music cue under a chaos beat.
- **Source:** Sergei Eisenstein, Vsevolod Pudovkin and Grigori Alexandrov, "Statement on Sound" (1928).

### Walla
*aka* crowd murmur, background walla
Unintelligible background crowd chatter that makes a space feel populated.
- **Say:** "Lay walla under the office wide, then drop it when she speaks."
- **Cast:** crowded places. **Skip:** when intelligible words would distract.
- **Ours:** a low murmur bed ducked under the important SFX.
- **Source:** https://en.wikipedia.org/wiki/Walla.

### Needle drop
*aka* needle-drop, licensed track
Dropping an existing recognisable song into a scene, often as the joke.
- **Say:** "Needle drop: a sincere ballad kicks in as the plan works."
- **Cast:** a song whose meaning comments on the picture. **Skip:** tracks you can't license for where the film plays.
- **Ours:** only with cleared music; otherwise a generated pastiche cue.
- **Source:** https://en.wikipedia.org/wiki/Needle_drop.

### Wilhelm scream
*aka* the Wilhelm
A stock scream sound effect reused in hundreds of films as a sound editors' in-joke.
- **Say:** "Wilhelm scream as the stick figure falls off the chart."
- **Cast:** an iykyk gag for film nerds. **Skip:** real falls or anything sincere.
- **Ours:** one use, short, under a tiny figure falling off-frame.
- **Source:** https://en.wikipedia.org/wiki/Wilhelm_scream.
