# Animation acting

How a character moves so it seems to think and have weight. The first twelve are Disney's 12 principles (Thomas and Johnston, *The Illusion of Life*, 1981); Staging, the third, is in the Staging and framing chapter. For a cut-out puppet, every spell here is a curve on a rig group: body, head, arms, pupils, brows, mouth.

### Squash and stretch
*aka* S&S
Deforming a shape on impact and speed while keeping its volume, to show weight and flexibility.
- **Say:** "Squash on the landing, 0.88 tall and 1.12 wide, then stretch as she pops back up."
- **Cast:** landings, jumps, fast moves and takes. **Skip:** rigid objects (a laptop doesn't squash) and calm beats.
- **Ours:** `scale(sx sy)` with the origin at the feet; keep sx·sy ≈ 1 so the volume holds.
- **Source:** https://en.wikipedia.org/wiki/Squash_and_stretch; John Lasseter, "Principles of Traditional Animation Applied to 3D Computer Animation" (SIGGRAPH 1987).

### Anticipation
*aka* antic, the wind-up
A small move in the opposite direction before the main action, so the audience sees it coming.
- **Say:** "Add an antic: she dips down and back before she throws."
- **Cast:** every significant action, and before every gag. **Skip:** surprise actions that should land without warning; there, remove the antic on purpose.
- **Ours:** 0.12–0.2 s dip of 8% in the opposite direction before the spring fires.
- **Source:** NFB on the 12 principles (https://blog.nfb.ca/blog/2015/03/20/12-principles-animation/).

### Straight ahead and pose to pose
*aka* straight-ahead action, pose-to-pose
Two ways to animate: frame by frame from the start, or key poses first and the in-betweens after.
- **Say:** "Go pose to pose: give me the five key poses on the beat grid before any motion."
- **Cast:** pose to pose for acting and timing; straight ahead for fire, liquids and chaos. **Skip:** straight ahead for anything that must hit a cue exactly.
- **Ours:** key poses as data in `cues.js`; springs interpolate between them.
- **Source:** https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation.

### Follow-through
*aka* follow through
Parts that keep moving after the main body stops, then settle.
- **Say:** "Follow through: when she stops, her hair and lanyard keep swinging for a few frames."
- **Cast:** every stop of a body with loose parts. **Skip:** rigid props or mechanical things.
- **Ours:** a damped spring on the hair or tie group, driven by the body's velocity.
- **Source:** https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation.

### Overlapping action
*aka* overlap, drag, successive breaking of joints
Different body parts moving at different rates, so motion ripples rather than moving as one block.
- **Say:** "Overlap it: the head leads, the shoulders follow two frames later, the arms drag behind."
- **Cast:** any full-body move of a cut-out, which otherwise looks like a sliding sticker. **Skip:** a deliberate stiff robot move.
- **Ours:** offset each rig group's spring start by 30–60 ms, head first.
- **Source:** Richard Williams, *The Animator's Survival Kit*; the motion-film skill (head leads, arms follow).

### Ease
*aka* slow in and slow out, cushion, ease in/ease out
More frames at the start and end of a move, fewer in the middle, so things accelerate and decelerate.
- **Say:** "Ease out of the pose fast, cushion into the end. No linear moves."
- **Cast:** almost every move. **Skip:** mechanical or constant motion (a conveyor belt), and impacts, which end abruptly.
- **Ours:** springs for position and scale, cubic eases for opacity and colour.
- **Source:** John Lasseter, "Principles of Traditional Animation Applied to 3D Computer Animation" (SIGGRAPH 1987).

### Arcs
*aka* the arc
Natural movement follows curved paths, not straight lines.
- **Say:** "Put the head on an arc as she turns; no straight slides."
- **Cast:** heads, hands, thrown objects. **Skip:** mechanical things that should move straight.
- **Ours:** move x and y on different springs or a ballistic curve, not a single linear tween.
- **Source:** https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation.

### Secondary action
*aka* secondary
A smaller action that supports the main one and adds character.
- **Say:** "Secondary action: she drums her fingers while she waits."
- **Cast:** a hold that needs life, or a beat that needs character. **Skip:** when it competes with the main action.
- **Ours:** a small loop on the hand group, paused whenever the face acts.
- **Source:** https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation.

### Timing
*aka* frame count, the timing
How many frames an action takes, which decides weight and mood.
- **Say:** "Timing: the turn takes 8 frames, the realisation 24."
- **Cast:** every action; pick it before spacing. **Skip:** never.
- **Ours:** spring durations in seconds in the feel table; nothing over 0.85 s for a single move.
- **Source:** Harold Whitaker and John Halas, *Timing for Animation*.

### Exaggeration
*aka* push it
Pushing a pose or motion further than real life so it reads.
- **Say:** "Push the pose 30% further; she's not surprised enough."
- **Cast:** key poses, takes, reactions. **Skip:** subtle acting in a close-up, where less reads more.
- **Ours:** brows lift 12 px for surprise, not 4.
- **Source:** https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation.

### Solid drawing
*aka* volume, form
Drawing forms with weight, volume and three dimensions.
- **Say:** "Keep it solid: the arms we draw need the same line weight and shading as the cast art."
- **Cast:** drawing new parts for a puppet. **Skip:** stylised flat design where solidity isn't the look.
- **Ours:** drawn arms and legs match the cast art's outline width and shadow side.
- **Source:** https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation.

### Appeal
*aka* charisma
A character the audience wants to watch, whether lovable or villainous.
- **Say:** "Add appeal: bigger eyes, a clearer silhouette, simpler shapes."
- **Cast:** character design and key poses. **Skip:** nothing; even villains need appeal.
- **Ours:** keep each person's real cast art; appeal comes from poses and timing, not redraws.
- **Source:** https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation.

### Spacing
*aka* charts, spacing chart, favouring
How far something moves between frames; tight spacing is slow, wide spacing is fast.
- **Say:** "Same timing, but favour the spacing toward the end so it slams into place."
- **Cast:** after timing is set, to shape how a move feels. **Skip:** mixing it up with timing; timing is when, spacing is how.
- **Ours:** the ease curve or spring bounce is the spacing chart.
- **Source:** Richard Williams, *The Animator's Survival Kit*.

### Pose hold
*aka* hold, the held pose
Keeping a pose still for frames so the audience can read it.
- **Say:** "Hit the pose and hold it eight frames before the next move."
- **Cast:** key poses and gag poses. **Skip:** a dead hold of more than about half a second; use a moving hold.
- **Ours:** springs settle, then the rig rests while the breathing loop runs.
- **Source:** Richard Williams, *The Animator's Survival Kit*.

### Moving hold
*aka* living hold, the hold that breathes
A held pose that keeps drifting slightly so the character doesn't look dead.
- **Say:** "Moving hold: keep the pose but let her drift up 2 px and blink once."
- **Cast:** any hold longer than half a second. **Skip:** a deliberate freeze-frame gag.
- **Ours:** breathing at about 0.25 Hz, ±1.5% scale, plus one blink.
- **Source:** Animation convention, often credited to Richard Williams, *The Animator's Survival Kit* (exact page unverified).

### Settle
*aka* the settle, overshoot
The small overshoot and recovery as a pose comes to rest.
- **Say:** "Let her settle: overshoot a hair, then ease back into the pose."
- **Cast:** the end of most moves. **Skip:** stiff, mechanical or deadpan moments.
- **Ours:** a spring with bounce 0.12–0.2 is a built-in settle.
- **Source:** Animation convention; motion-film's feel tokens.

### Smear
*aka* smear frame, multiples
A stretched, blurred drawing on one frame of a very fast move.
- **Say:** "Smear frame on the arm swing: one stretched frame, then the pose."
- **Cast:** very fast actions that would otherwise strobe. **Skip:** multiples (ghosted copies) when the style avoids them; prefer one stretched shape.
- **Ours:** for one frame, stretch the arm group 1.8× along its path, no copies.
- **Source:** https://en.wikipedia.org/wiki/Smear_frame; Chuck Jones's *The Dover Boys* (1942).

### The snap
*aka* snappy timing, pose to pose snap
A move that hits its pose almost instantly with little in-between, giving it punch.
- **Say:** "Snap into the pose: three frames, no cushion in, then hold."
- **Cast:** takes, punchlines, gestures that should feel decisive. **Skip:** gentle or emotional moments.
- **Ours:** a spring of 0.15–0.2 s with low bounce, then a hold.
- **Source:** Animation convention, associated with Warner Bros. and John Kricfalusi's teaching.

### Keys, breakdowns and in-betweens
*aka* extremes, passing positions, tweens
Keys tell the story, breakdowns define how you get between them, in-betweens fill the rest.
- **Say:** "Add a breakdown halfway: she dips before rising, instead of a straight blend."
- **Cast:** shaping motion beyond a straight A-to-B. **Skip:** tiny moves where A-to-B is enough.
- **Ours:** keys are cue poses; a breakdown is an intermediate pose at a midpoint time.
- **Source:** https://en.wikipedia.org/wiki/Inbetweening.

### On ones and on twos
*aka* ones, twos, stepped
Drawing a new image every frame (ones) or every second frame (twos).
- **Say:** "Put the puppet on twos for a handmade feel; keep the camera on ones."
- **Cast:** twos for a crafted, choppy look. **Skip:** fast pans on twos; they strobe.
- **Ours:** quantise the puppet's `t` to 1/12 s steps while the camera uses real `t`.
- **Source:** https://en.wikipedia.org/wiki/Animation#Techniques; *Spider-Man: Into the Spider-Verse* (2018).

### Boil
*aka* line boil, line wobble
Lines that shimmer slightly between frames, as if redrawn by hand.
- **Say:** "Add boil on the ink lines, gentle, 12 times a second."
- **Cast:** a hand-drawn feel on static art. **Skip:** text and UI that must stay crisp.
- **Ours:** the `#boil` SVG filter (feTurbulence reseeded 12 times a second, displacement 5).
- **Source:** Animation usage; the motion-film skill.

### Cycle
*aka* walk cycle, loop, contact/down/passing/up positions
A short animation that loops seamlessly (walk, run, breathing).
- **Say:** "Use a walk cycle, 12 frames a step, with a bob on the passing position."
- **Cast:** walks, runs, idle loops. **Skip:** when a cut would skip the walk (see Shoe leather).
- **Ours:** leg rotation as `sin(2π·t/period)` with the body bobbing at twice the frequency.
- **Source:** https://en.wikipedia.org/wiki/Walk_cycle; Richard Williams, *The Animator's Survival Kit*, "Walks" (pp. 102–175).

### Lip sync
*aka* mouth chart, phonemes, replacement mouths
Matching mouth shapes to the dialogue's sounds.
- **Say:** "Lip-sync the line with five mouth shapes; hit the M, B and P closed."
- **Cast:** any spoken line or voiceover. **Skip:** speech bubbles without audio; use one or two mouth shapes.
- **Ours:** swap the rig's mouth shapes (smile, flat, O, wobble, grin) per syllable time.
- **Source:** https://en.wikipedia.org/wiki/Lip_sync; Preston Blair's mouth chart.

### Blink and eye dart
*aka* the blink, eye darts
Blinks and small fast eye movements that show thought.
- **Say:** "Blink as she changes her mind; dart the eyes left before she answers."
- **Cast:** every change of thought. **Skip:** blinks on a regular timer; that reads as mechanical.
- **Ours:** blink with |cos| over 0.14 s; darts of 4–6 px in 2 frames.
- **Source:** Animation acting convention; Ed Hooks, *Acting for Animators*.

### Accent
*aka* hit, the accent, hard accent, soft accent
The sharpest point of a move, often where sound and picture meet.
- **Say:** "Accent the head nod on the drum hit."
- **Cast:** gestures that should feel deliberate. **Skip:** every move; accents only work against unaccented moves.
- **Ours:** align the spring's start or end with a cue in `cues.js` shared by the SFX.
- **Source:** Richard Williams, *The Animator's Survival Kit*, "Takes and Accents" (pp. 285–295: a hard accent bounces back, a soft accent continues).

### Hitstop
*aka* hit-stop, hit pause, freeze frames
Freezing both parties for a few frames at the moment of impact so the hit feels heavy.
- **Say:** "Hitstop of 60 ms on the stamp landing; freeze the stamp, keep the camera kicking."
- **Cast:** the three to six biggest impacts of the piece. **Skip:** small hits and anything that isn't an impact.
- **Ours:** `hitStop` remaps motion time while the camera reads real time.
- **Source:** Masahiro Sakurai's game-design talks; lauren (@poteto), "learn new words" (https://x.com/poteto/status/2128224903812006072); tekminewe's game-feel cheat sheet (https://www.tekminewe.com/cheatsheets/game-feel).

### Impact frame
*aka* flash frame, impact flash
One or two stylised frames at a hit (inverted colour, bold lines, blank background) that print the moment.
- **Say:** "One impact frame on the reveal: invert to black and white for 2 frames."
- **Cast:** the single biggest hit. **Skip:** frequent use, and anything flash-sensitive; one per film at most.
- **Ours:** a full-frame flash in `engine.js` or an inverted palette for 2 frames.
- **Source:** anime and fighting-game usage; lauren (@poteto), "learn new words" (https://x.com/poteto/status/2128224903812006072).

### Thumbnails
*aka* thumbnail sketches, thumbs
Tiny rough drawings to explore poses and staging before committing.
- **Say:** "Thumbnail five versions of the take before animating."
- **Cast:** at the start of any acting beat. **Skip:** when the pose is already obvious.
- **Ours:** snapshot rough poses at several cue times as a contact sheet.
- **Source:** Standard animation practice; Ed Hooks, *Acting for Animators*.

### Twinning
*aka* twins, mirror pose
Both sides of a body, or two characters, doing exactly the same thing at the same time.
- **Say:** "Break the twinning: one arm leads, the other follows, and they don't mirror."
- **Cast:** a critique note on any symmetric pose. **Skip:** deliberately robotic or synchronised gags.
- **Ours:** offset left and right arm springs by 40 ms and different amplitudes; offset two characters' blinks.
- **Source:** Richard Williams, *The Animator's Survival Kit*, "Symmetry or 'Twinning'" (p. 324).

### Weight
*aka* sell the weight, floaty (when missing)
Showing an object's mass through timing, squash and how it settles.
- **Say:** "It feels floaty; sell the weight with a faster fall and a heavier settle."
- **Cast:** anything that lands, lifts or pushes. **Skip:** weightless things (balloons, ghosts).
- **Ours:** gravity at 3600 px/s², a squash on landing, and a short hitstop.
- **Source:** Richard Williams, *The Animator's Survival Kit*.

### Cut-out animation
*aka* cutout, limited animation, puppet animation
Animating flat pieces (paper, vector, photo) hinged at joints rather than redrawing each frame.
- **Say:** "Treat it as cut-out: rotate the parts at their joints, don't redraw them."
- **Cast:** flat cast art turned into acting puppets. **Skip:** expecting full drawn deformation; cut-outs act through pose and timing.
- **Ours:** prop-free body edit plus drawn arms, legs, pupils and eyelids as rig groups.
- **Source:** https://en.wikipedia.org/wiki/Cutout_animation; https://en.wikipedia.org/wiki/Limited_animation.

### Stagger
*aka* vibration, the shudder
A rapid back-and-forth vibration that decays, as when an arrow hits a tree or a character trembles.
- **Say:** "Stagger the sign when it slams down: six frames of shudder, shrinking."
- **Cast:** impacts on springy things, shivers, and trembling takes. **Skip:** rigid things that would just stop.
- **Ours:** alternate rotation ±4° every two frames, decaying to zero over 0.3 s.
- **Source:** Richard Williams, *The Animator's Survival Kit*, "Timing, Staggers, Wave and Whip" (p. 297).

### Whip action
*aka* whip, wave action
A wave of motion running along a limb or tail that ends in a fast flick at the tip.
- **Say:** "Whip the arm on the throw: the shoulder leads, the wrist flicks last."
- **Cast:** throws, flourishes and tails. **Skip:** stiff or careful moves.
- **Ours:** offset each arm segment's rotation spring, with the last segment snapping faster.
- **Source:** Richard Williams, *The Animator's Survival Kit*, "Whip Action" and "Wave Action" (p. 301).

### Sneak
*aka* sneak walk, tiptoe sneak
The exaggerated tiptoe walk of a character trying not to be noticed.
- **Say:** "Sneak her out of frame: high knees, long holds on each tiptoe."
- **Cast:** comic stealth. **Skip:** when the character has nothing to hide.
- **Ours:** a slow cycle with long holds on the up position and a body lean.
- **Source:** Richard Williams, *The Animator's Survival Kit*, "Sneaks" (p. 167).

### Juice
*aka* game feel, juiciness
Layered extra feedback (shake, flashes, particles, squash, sound) that makes simple actions feel good.
- **Say:** "Juice the stamp: squash, a ring, two flecks of ink, a thud and 30 ms of hitstop."
- **Cast:** the few actions the film is about. **Skip:** everything; juice on every beat is noise.
- **Ours:** add one feedback layer at a time and stop when the hit reads.
- **Source:** Martin Jonasson and Petri Purho, "Juice it or lose it" (https://www.youtube.com/watch?v=Fy0aCDmgnxg).
