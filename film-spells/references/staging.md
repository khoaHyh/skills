# Staging and framing

What is in the frame, where, and what the eye lands on first.

### Staging
*aka* clear staging, presenting the idea
Present one idea per shot so plainly that it reads in a single glance.
- **Say:** "Stage it: one thing happens here, and nothing else moves while it does."
- **Cast:** every beat; it is the first principle to check when a frame feels busy. **Skip:** never; when a frame is deliberately busy, stage the one thing that matters within the mess.
- **Ours:** while the puppet lifts the stamp, freeze the background cards so the stamp is the only motion on screen.
- **Source:** Thomas and Johnston, *The Illusion of Life* (12 principles); SIGGRAPH staging notes (https://education.siggraph.hosting.acm.org/static/HyperGraph/animation/character_animation/principles/staging.htm).

### Silhouette
*aka* silhouette test, readable pose
A pose that still reads when the character is filled solid black.
- **Say:** "Check the silhouette: pull the arm off the torso so the point reads as a shape."
- **Cast:** key poses, especially the gag pose and the take. **Skip:** in-betweens and fast moves nobody can read anyway.
- **Ours:** set the rig's fill to black in a snapshot; if the drawn arm disappears into the body, swing it out from the shoulder.
- **Source:** Animation Mentor on silhouette (https://newsletters.animationmentor.com/newsletter/0407/feature_geek.html).

### Blocking
*aka* stage blocking, the blocking
Where characters stand and move within the frame across a scene.
- **Say:** "Re-block it: she enters left, crosses to the desk, ends frame right of the monitor."
- **Cast:** before animating any scene with more than one character or a walk. **Skip:** single locked poses; there is nothing to block.
- **Ours:** sketch each beat's x positions in `cues.js` before touching springs, so no two puppets cross for no reason.
- **Source:** Theatre and film usage (https://en.wikipedia.org/wiki/Blocking_(stage)).

### Shot size
*aka* wide, medium, close-up, extreme close-up (WS, MS, CU, ECU)
How much of the subject the frame holds, from the whole room down to one eye.
- **Say:** "Go wide for the setup so we see the whole desk; cut to a close-up for her reaction."
- **Cast:** pick it from the joke's information: wide for physical relationships, close for feeling or detail. **Skip:** changing size without a reason; every jump should reveal something.
- **Ours:** scale the stage group from 1 to 2.4 around the face for a close-up, rather than scaling the puppet.
- **Source:** Every Frame a Painting on Keaton, via https://thefilmstage.com/buster-keaton-and-the-art-of-the-gag; https://en.wikipedia.org/wiki/Close-up.

### Establishing shot
*aka* the establisher, master wide
An opening wide that tells the audience where they are before the action starts.
- **Say:** "Open on an establisher: the whole office for one bar, then push in."
- **Cast:** a new location, or after a dimensional shift when geography changed. **Skip:** a 40 s film whose first frame must already be the real artifact; establish inside the action instead.
- **Ours:** the first 0.6 s shows the full workspace at small scale before the camera finds the puppet.
- **Source:** https://en.wikipedia.org/wiki/Establishing_shot.

### Two-shot
*aka* 2-shot
One frame holding two characters, so their relationship plays without a cut.
- **Say:** "Hold the two-shot; let him react while she talks, no cutting."
- **Cast:** a reaction needs to be seen at the same moment as the action. **Skip:** when one face must own the moment; cut to a single.
- **Ours:** two puppets side by side on the same baseline; offset their blink and breathing timing so they don't twin.
- **Source:** https://en.wikipedia.org/wiki/Two_shot.

### Insert
*aka* insert shot, detail shot, cut-in, cutaway
A close shot of an object or detail cut into a scene.
- **Say:** "Cut to an insert of the screen: the error message, held for its read time, then back."
- **Cast:** the gag depends on a detail too small to read in the wide. **Skip:** the detail already reads in the wide; an insert there just slows the beat.
- **Ours:** a full-frame card of the actual chat message, then back to the puppet reading it.
- **Source:** https://en.wikipedia.org/wiki/Insert_(filmmaking).

### Rule of thirds
*aka* thirds grid, power points
Placing the subject on a third line of the frame rather than the centre.
- **Say:** "Put her eyes on the top third and give the screen the empty two thirds."
- **Cast:** a character looks or moves toward something in frame. **Skip:** when centring is the joke or the style (see Symmetrical framing).
- **Ours:** on 1920×1080, the head sits near x 640 or x 1280.
- **Source:** https://en.wikipedia.org/wiki/Rule_of_thirds.

### Lead room
*aka* nose room, looking room; with headroom
Empty space in front of where a character faces or moves; headroom is the space above the head.
- **Say:** "Give him lead room on the right, he's about to be hit from that side."
- **Cast:** a character looks or moves across frame. **Skip:** deliberately cramped framing that makes someone feel boxed in or surprised from behind.
- **Ours:** when the puppet's gaze targets frame right, offset the camera so 60% of the width is in front of its face.
- **Source:** https://en.wikipedia.org/wiki/Lead_room.

### Negative space
*aka* empty space, air
Deliberately empty area in the frame that gives the subject weight or isolation.
- **Say:** "Shrink her and leave the frame empty around her; the emptiness is the joke."
- **Cast:** loneliness, smallness, a pause, or to set up something entering the empty area. **Skip:** information beats where the space would just look unfinished.
- **Ours:** a tiny puppet bottom-left on a plain paper ground, then one notification drops into the empty space.
- **Source:** https://en.wikipedia.org/wiki/Negative_space.

### Depth staging
*aka* staging in depth, foreground/midground/background
Arranging action across near, middle and far layers so a still frame carries depth and a second story.
- **Say:** "Stage it in depth: the pile of tickets foreground, her midground, the clock background."
- **Cast:** a gag needs two things visible at once (a reaction in front, the cause behind). **Skip:** small screens where the far layer becomes unreadable.
- **Ours:** three z-indexed groups with different scales; blur the far one 2 px.
- **Source:** David Bordwell, *On the History of Film Style* (staging in depth); https://en.wikipedia.org/wiki/Deep_focus.

### Frame within a frame
*aka* internal frame
Using a doorway, window or screen inside the shot to frame the subject a second time.
- **Say:** "Frame her inside the laptop screen, so we see her through the app."
- **Cast:** to isolate a character, or comment that they are trapped or watched. **Skip:** when the inner frame competes with the subject for the eye.
- **Ours:** the puppet seen through a browser window's rounded rectangle, with the UI chrome as the frame.
- **Source:** Standard composition vocabulary; https://en.wikipedia.org/wiki/Mise-en-sc%C3%A8ne.

### Symmetrical framing
*aka* centre framing, the Wes Anderson frame
The subject dead centre in a balanced, flat, often frontal frame.
- **Say:** "Square it up: dead centre, flat-on, everything mirrored left and right."
- **Cast:** deadpan comedy, an iykyk design nod, or a tableau that holds still for a beat. **Skip:** shots that need tension or movement; symmetry reads as stable.
- **Ours:** puppet centred on x 960, props mirrored, camera locked off for the whole beat.
- **Source:** A practitioner style rather than a rule; see Kogonada's "Wes Anderson // Centered" (https://vimeo.com/89302848).
- **Coinage:** "the Wes Anderson frame" is fan shorthand; "symmetrical" or "centre-framed" is the crew term.

### Off-screen space
*aka* offscreen, the space beyond the frame
Action implied outside the frame, heard or reacted to rather than shown.
- **Say:** "Keep the crash off-screen: we only hear it and see her flinch."
- **Cast:** the imagined thing is funnier or bigger than anything you could draw. **Skip:** when the audience would not know what happened.
- **Ours:** a thud SFX and the camera kicking left while the puppet's eyes snap toward frame left.
- **Source:** Noël Burch, *Theory of Film Practice*; Edgar Wright's frame-edge gags, via https://laughingsquid.com/how-to-do-visual-comedy-an-analysis-of-director-edgar-wrights-humorous-cinematic-styles-and-techniques/.

### Frame-edge entrance
*aka* entrance and exit, clearing frame
Characters or objects entering and leaving through the frame's edge as if it were a door.
- **Say:** "Have her exit frame right, hold the empty frame a beat, then she pops back in."
- **Cast:** comic entrances and exits; a re-entry gag. **Skip:** objects that should simply appear; not everything needs a journey.
- **Ours:** spring the puppet's x from −300 to 420; for the re-entry, only the head leans in from the edge.
- **Source:** Edgar Wright analysis above; Every Frame a Painting, "How to Do Visual Comedy".

### 180° rule
*aka* the axis, the line, screen direction
Keep the camera on one side of the line between two characters so left and right stay consistent across cuts.
- **Say:** "Keep screen direction: she always faces right, the bug always comes from the right."
- **Cast:** any scene cut into more than one shot, and any chase or confrontation. **Skip:** crossing the line on purpose to disorient, once.
- **Ours:** never mirror a puppet's art between beats unless the story turned it around.
- **Source:** https://www.adobe.com/creativecloud/video/discover/what-is-the-180-degree-rule.

### Eye trace
*aka* eye-trace, leading the eye
Where the viewer's eye is at the end of a shot, and where the next important thing sits after the cut.
- **Say:** "Respect eye trace: the next shot's stamp lands where her hand just was."
- **Cast:** fast cutting, so the viewer never hunts for the subject. **Skip:** a cut meant to jolt; then break it on purpose.
- **Ours:** snapshot 0.1 s before and after each cut; the focal point should be within about 200 px.
- **Source:** Walter Murch, *In the Blink of an Eye*; https://www.provideocoalition.com/aotc-murch-books/.
- **Coinage:** Murch named it; editors now use it widely.

### Line of action
*aka* action line
The single curve that runs through a pose, giving it direction and energy.
- **Say:** "Push the line of action: one clean C-curve from the heel to the head."
- **Cast:** every key pose, especially the anticipation and the take. **Skip:** limp or tired poses, where a flat line is the point.
- **Ours:** rotate the torso group and tilt the head in the same direction so the cut-out reads as one curve.
- **Source:** Preston Blair, *Cartoon Animation*; https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation.

### Leading lines
*aka* converging lines
Lines in the set (a desk edge, a road, a row of cards) that run toward the subject and pull the eye there.
- **Say:** "Use leading lines: angle the card rows so they all point at her face."
- **Cast:** a busy frame where the subject must still win the eye. **Skip:** when the lines lead off-frame or to nothing; they pull the eye there instead.
- **Ours:** skew the background grid so its lines converge on the puppet's head.
- **Source:** https://en.wikipedia.org/wiki/Leading_lines.

### Dirty single
*aka* dirty frame; opposite: clean single
A shot of one character with a sliver of another (a shoulder, a blurred head) in the near foreground.
- **Say:** "Dirty single on her: his blurred shoulder in the left edge, her face sharp."
- **Cast:** keeping two characters connected while one performs. **Clean single** (nobody else in frame) for isolation. **Skip:** when the foreground sliver covers the face or a name tag.
- **Ours:** the other puppet's art at 1.4× scale, blurred 4 px, cropped by the left edge.
- **Source:** StudioBinder's camera shot guide (https://www.studiobinder.com/blog/ultimate-guide-to-camera-shots).

### Color script
*aka* colorscript, colour keys
One small painted frame per beat, laid out in order, that maps the film's mood through colour and light before production.
- **Say:** "Make a color script: one swatch per beat, warm for the plan, cold for the storm, and the window the only warm thing at the end."
- **Cast:** before building, to plan the palette's arc across beats. **Skip:** changing palette every beat with no arc; the script exists to show one.
- **Ours:** a contact sheet of snapshots at each beat's midpoint, read as a strip of colour.
- **Source:** Pixar in a Box, "Color scripts" (https://www.khanacademy.org/computing/pixar/art-of-lighting/introduction-to-virtual-lighting/v/colorscripts); Ralph Eggleston's *Toy Story* colorscript.
