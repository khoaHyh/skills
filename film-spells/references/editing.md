# Editing and pacing

When to cut, what to cut to, and how long to hold. In a code film every cut is a time in `cues.js`; these spells decide which time.

### Cut on action
*aka* match on action, action cut
Cutting in the middle of a movement so the motion carries the eye across the cut.
- **Say:** "Cut on action: start the arm swing in the wide, finish it in the close-up."
- **Cast:** any change of shot size or angle during a move. **Skip:** a cut meant to feel abrupt; cut on stillness then.
- **Ours:** cut at the fastest frame of the swing, then continue the same spring in the new shot.
- **Source:** https://vimeo.com/blog/post/guide-to-film-cuts; https://en.wikipedia.org/wiki/Cutting_on_action.

### Match cut
*aka* graphic match
A cut between two shots joined by a matching shape, motion or composition.
- **Say:** "Match cut: the round coffee mug becomes the round loading spinner."
- **Cast:** jumping place or time while telling the audience the two are related. **Skip:** when the visual rhyme doesn't mean anything; it reads as a stunt.
- **Ours:** align the two circles' centre and radius exactly across the cut frame.
- **Source:** https://en.wikipedia.org/wiki/Match_cut.

### Smash cut
*aka* smash to
An abrupt cut from one scene to a sharply contrasting one, usually mid-moment.
- **Say:** "She says 'this'll be quick'; smash cut to three hours later, surrounded by tabs."
- **Cast:** undercutting a confident line with the reality. **Skip:** soft transitions; the contrast must be loud.
- **Ours:** a hard cut on the last syllable, with the new scene's sound starting full volume.
- **Source:** https://en.wikipedia.org/wiki/Smash_cut.

### Jump cut
*aka* jump
A cut within the same shot that skips time, so the subject seems to jump.
- **Say:** "Three jump cuts of her in different slumped poses to show the afternoon passing."
- **Cast:** compressing time or showing restlessness. **Skip:** when continuity should feel smooth.
- **Ours:** same camera, three poses swapped on the beat with no tween between them.
- **Source:** https://en.wikipedia.org/wiki/Jump_cut.

### Cross-cutting
*aka* parallel editing, intercutting
Alternating between two actions happening at the same time.
- **Say:** "Cross-cut her typing faster with the progress bar filling slower."
- **Cast:** a race, a countdown, or two sides of a misunderstanding. **Skip:** when the two threads never converge.
- **Ours:** alternate shots on every bar, then on every beat as the race tightens.
- **Source:** https://en.wikipedia.org/wiki/Cross-cutting.

### Montage
*aka* training montage, time-passage montage
A rapid sequence of short shots that compresses time or builds an idea.
- **Say:** "Training-montage it: four shots, one per beat, each a small win."
- **Cast:** showing progress fast; parody of a training montage. **Skip:** when one strong shot would say it.
- **Ours:** four cards cut on quarter notes, each with a different puppet pose.
- **Source:** https://en.wikipedia.org/wiki/Montage_(filmmaking).

### Kuleshov effect
*aka* the Kuleshov experiment
Viewers read a neutral face differently depending on what is cut next to it.
- **Say:** "Use Kuleshov: same blank face, but cut after the cake card it reads as hungry."
- **Cast:** making a static puppet face act through editing. **Skip:** when the face is already doing the acting.
- **Ours:** reuse one neutral puppet pose against two different cards to get two different reactions.
- **Source:** https://en.wikipedia.org/wiki/Kuleshov_effect.

### Reaction shot
*aka* reaction, the cutaway to the face
A shot of a character reacting to what just happened.
- **Say:** "Give me a reaction shot after the reveal, held long enough for the blink."
- **Cast:** after any reveal; the audience laughs on the reaction as much as the event. **Skip:** when the event is the punchline and a reaction would explain it.
- **Ours:** a close-up on the puppet with a slow blink and pupils sliding to camera.
- **Source:** https://en.wikipedia.org/wiki/Reaction_shot.

### Shot reverse shot
*aka* shot/reverse, the over-the-shoulder pattern
Alternating between two characters facing each other, usually over the shoulder.
- **Say:** "Shot reverse shot for the argument, holding screen direction."
- **Cast:** conversations and stand-offs. **Skip:** when a two-shot keeps both reactions visible at once.
- **Ours:** mirror the camera offset, not the puppet art, between the two shots.
- **Source:** https://en.wikipedia.org/wiki/Shot_reverse_shot.

### Hard cut
*aka* straight cut, cut
An instantaneous change from one shot to the next, with no transition.
- **Say:** "Hard cuts only in this section; no dissolves."
- **Cast:** almost always; it is the default. **Skip:** when the transition itself is a gag or shows time passing (dissolve).
- **Ours:** flip `show()` on the frame time in `cues.js`; nothing tweens.
- **Source:** https://vimeo.com/blog/post/guide-to-film-cuts.

### Hidden cut
*aka* invisible cut, stitch, body wipe
A cut disguised inside a whip, a passing object or a dark frame so the shot seems continuous.
- **Say:** "Hide the cut behind the stack of paper crossing frame."
- **Cast:** to fake a long take, or to move between places without breaking flow. **Skip:** when the audience should feel the jump.
- **Ours:** swap scenes while a foreground card fully covers the frame for one frame.
- **Source:** Standard VFX and editing usage, e.g. *Rope* (1948) and *Birdman* (2014).

### Iris out
*aka* iris in, iris shot
A circle closes on (or opens from) a point in the frame, the classic cartoon ending.
- **Say:** "Iris out on her wink, then hold black for a beat."
- **Cast:** cartoon endings, an iykyk nod to Looney Tunes, or opening from an impact point. **Skip:** mid-film transitions that should feel modern.
- **Ours:** `clip-path: circle()` from 2300 px to 0 around the puppet's eye in 0.5 s.
- **Source:** https://en.wikipedia.org/wiki/Iris_shot.

### Cut to black
*aka* smash to black, blackout
Ending a scene by cutting instantly to black, often on the laugh.
- **Say:** "Cut to black on the 'oh no', and hold black half a second before the card."
- **Cast:** the end of a sketch or the button. **Skip:** when a fade or a hold would let the moment land softer.
- **Ours:** a full-frame black layer on a frame time, with the music cut at the same frame.
- **Source:** Sketch and TV editing usage; the blackout sketch ends this way (see Button, under Comedy).

### Hold
*aka* hang time, let it breathe, air
Letting a shot run past the action so a moment has time to land.
- **Say:** "Hold on her face another half-second after the line. Then leave."
- **Cast:** after a reveal, a joke or an emotional line. **Skip:** information shots that have already read; hold until it lands, then go.
- **Ours:** read time is 0.5 s plus 0.3 s a word; a reaction gets 0.4–0.8 s on top.
- **Source:** Editing convention; Walter Murch, *In the Blink of an Eye*.

### Late in, early out
*aka* enter late, leave early
Start each scene as late as possible and leave as soon as its point is made.
- **Say:** "Come in late: start when she's already mid-panic, not when she sits down."
- **Cast:** every scene of a short. **Skip:** when the slow build is the joke.
- **Ours:** trim each beat's head until the first frame already has the problem visible.
- **Source:** William Goldman, *Adventures in the Screen Trade*; widely taught screenwriting maxim.

### Shoe leather
*aka* cut the shoe leather
Transitional action (walking in, sitting down) that carries no story.
- **Say:** "Cut the shoe leather: no walk to the desk, just cut to her at it."
- **Cast:** whenever a beat shows getting from A to B. **Skip:** when the journey is the gag.
- **Ours:** a hard cut instead of animating the walk cycle.
- **Source:** Common editing and screenwriting term.

### Cutting rhythm
*aka* pace, tempo, accelerating cuts
The pattern of shot lengths that sets the pulse of a sequence.
- **Say:** "Accelerate the cutting: two bars, one bar, half, quarter, then hold."
- **Cast:** building toward a peak; then contrast it with a long hold. **Skip:** an even rhythm throughout; uniform pace is boring.
- **Ours:** cut lengths on the 120 BPM grid shrinking 2 s, 1 s, 0.5 s, 0.25 s into the peak.
- **Source:** Walter Murch, *In the Blink of an Eye* (rhythm in the Rule of Six).

### Cutting to the beat
*aka* cut on the beat, beat-synced edit
Placing cuts and hits on the music's beats.
- **Say:** "Cut on the downbeats in the montage, but put the punchline on the off-beat."
- **Cast:** montages and hype sections. **Skip:** dialogue and comedy beats that need their own timing; mechanical sync kills a joke.
- **Ours:** cue times are multiples of 0.5 s at 120 BPM; nudge comedic hits off the grid by 2–4 frames when they feel robotic.
- **Source:** the motion-film skill's beat grid; standard music-video practice.

### Rule of Six
*aka* Murch's six
Murch's ranked reasons for a cut: emotion, story, rhythm, eye trace, the 2D plane, 3D space.
- **Say:** "This cut breaks eye trace but it's right for emotion; Rule of Six says keep it."
- **Cast:** when two cut points compete; emotion wins over continuity. **Skip:** as a checklist for every cut.
- **Ours:** when a puppet's position jumps across a cut but the reaction lands better, keep the reaction.
- **Source:** Walter Murch, *In the Blink of an Eye* (https://cloud.wikis.utexas.edu/wiki/spaces/rtf318/pages/80022510/Murch+s+Rule+of+Six).
- **Coinage:** Murch's personal framework.

### Cold open
*aka* teaser, pre-title sequence
Starting straight into a scene before any title or setup.
- **Say:** "Cold open on the error message, title at 4 s."
- **Cast:** short-form, where the first second must already be interesting. **Skip:** when the audience needs context to get the first joke.
- **Ours:** frame 0 is the real artifact on screen; the title lands after the first beat.
- **Source:** https://en.wikipedia.org/wiki/Cold_open.

### Animatic
*aka* story reel, Leica reel
The storyboard timed to the soundtrack, used to judge pacing before animating.
- **Say:** "Make an animatic first: boards on the beat grid with the temp mix, no animation."
- **Cast:** before building any beat, to test timing cheaply. **Skip:** never on anything over 10 s.
- **Ours:** static key poses swapped at each cue time with the mix playing; snapshot a contact sheet.
- **Source:** https://en.wikipedia.org/wiki/Animatic.
