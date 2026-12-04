# 2D to 3D

How a flat cut-out world gains or flaunts depth. In HyperFrames these are CSS 3D transforms (`perspective`, `rotateY`, `translateZ`) or layered parallax on the stage.

### Dimensional shift
*aka* the dimension jump, going 3D
A flat world suddenly becomes three-dimensional (or the reverse) as a story event.
- **Say:** "Dimensional shift at the turn: the flat office swings into 3D as she realises."
- **Cast:** once, as a story beat the characters notice. **Skip:** as decoration; a shift without a reason reads as a style change.
- **Ours:** at the cue, ramp `perspective` from none to 1200 px and rotate the stage 25° on Y.
- **Source:** *The Simpsons*, "Homer³" (https://history.siggraph.org/?p=208945).
- **Coinage:** descriptive phrase; not a crew term.

### Parallax
*aka* parallax scrolling, depth layering
Layers moving at different speeds as the camera moves, so closer things move faster.
- **Say:** "Parallax the background: far layer at 0.3×, mid at 0.6×, front at 1×."
- **Cast:** any camera move across a layered scene. **Skip:** locked-off shots, where there's no movement to show it.
- **Ours:** multiply each layer's translate by its depth factor.
- **Source:** https://en.wikipedia.org/wiki/Parallax_scrolling.

### Multiplane camera
*aka* multiplane
Disney's rig that shot flat art on stacked glass layers at different distances, for depth in 2D.
- **Say:** "Multiplane it: four layers of the office at different depths, with the camera pushing through."
- **Cast:** a push-in or a dreamy move through flat art. **Skip:** quick cuts; it needs time to be seen.
- **Ours:** stacked groups with different scale and blur as the camera pushes.
- **Source:** https://en.wikipedia.org/wiki/Multiplane_camera; *The Old Mill* (1937).

### 2.5D
*aka* two-and-a-half D, pseudo-3D, camera projection
Flat elements arranged and moved in 3D space so they look dimensional without being modelled.
- **Say:** "Go 2.5D: keep the puppets flat cards, but place them in real depth and orbit the camera."
- **Cast:** a dimensional moment that keeps the hand-drawn look. **Skip:** wide orbits, where the cards visibly go edge-on.
- **Ours:** puppets as `translateZ` cards under a parent with `perspective`.
- **Source:** https://en.wikipedia.org/wiki/2.5D.

### The paper turn
*aka* cardboard reveal, paper-thin reveal, the Paper Mario turn
Rotating a flat character edge-on to reveal it's paper-thin, usually as a joke.
- **Say:** "Paper turn: she spins 90° and disappears into a line, then turns back."
- **Cast:** a gag about flatness, or to hide a costume change. **Skip:** characters meant to feel solid.
- **Ours:** `rotateY` from 0 to 90°, swap art at 90°, then back to 0.
- **Source:** *Paper Mario* (2000) and its sequels.
- **Coinage:** descriptive, not standard crew usage.

### Billboarding
*aka* billboard sprites, camera-facing cards
Flat sprites that always turn to face the camera, even as it orbits.
- **Say:** "Billboard the puppets: when the camera orbits, they keep facing us."
- **Cast:** a 3D camera move with flat characters. **Skip:** when the paper turn is the joke.
- **Ours:** counter-rotate each puppet card by the stage's Y rotation.
- **Source:** Game and real-time graphics usage; *Doom* (1993) sprites.

### Turnaround
*aka* model sheet turnaround, rotation sheet
A character drawn from several angles (front, three-quarter, side, back).
- **Say:** "Make a three-quarter turnaround so she can turn her head in 3D."
- **Cast:** a puppet that must turn more than a few degrees. **Skip:** if the cast art is flat-front only; use billboarding instead.
- **Ours:** a second image edit of the cast art at three-quarter view, swapped at the midpoint of the turn.
- **Source:** https://en.wikipedia.org/wiki/Model_sheet.

### Orbit
*aka* arc shot, orbit shot, the 360
The camera circles around the subject.
- **Say:** "Orbit 60° around her desk while she stands frozen."
- **Cast:** a heroic or frozen-time moment. **Skip:** long orbits with flat art; edge-on cards break the illusion.
- **Ours:** `rotateY` on the stage from −30° to 30° with billboarded puppets.
- **Source:** Standard camera vocabulary.

### Forced perspective
*aka* forced perspective illusion
Making objects seem larger, smaller or nearer than they are by placing them at different distances.
- **Say:** "Forced perspective: she pinches the tiny boss between her fingers."
- **Cast:** a size gag. **Skip:** when the camera moves, which reveals the trick (unless the reveal is the joke).
- **Ours:** scale the far puppet down and align its feet with the near puppet's fingers.
- **Source:** https://en.wikipedia.org/wiki/Forced_perspective.

### Frame break
*aka* breaking the frame, pop-out
An element escapes the edge of a frame or screen into the space around it.
- **Say:** "Frame break: the error message bursts out of the laptop screen into the room."
- **Cast:** a moment when the problem gets out of hand. **Skip:** frequent use; it's a single-peak device.
- **Ours:** move the card from inside the screen's clip group to a front layer at the cue.
- **Source:** Comics and motion-design usage.

### Diorama
*aka* pop-up book, shadow box
A scene built as a small box of flat layers, often seen from a slight angle.
- **Say:** "Show the office as a diorama: tilt the whole stage 15° so we see the layers."
- **Cast:** a reveal of the whole world, or the end card. **Skip:** dialogue beats.
- **Ours:** the stage tilted with `rotateX` and the layers spaced in `translateZ`.
- **Source:** Stop-motion and paper-craft usage; Wes Anderson's sets.

### Stepped 3D
*aka* 3D on twos, the Spider-Verse look
3D motion deliberately animated in steps, like hand-drawn animation, rather than smooth.
- **Say:** "Put the 3D move on twos so it still feels drawn."
- **Cast:** keeping the hand-made feel during a dimensional moment. **Skip:** camera moves, which should stay smooth.
- **Ours:** quantise the stage rotation to 1/12 s while the camera stays on ones.
- **Source:** *Spider-Man: Into the Spider-Verse* (2018).
- **Coinage:** "the Spider-Verse look" is fan shorthand.

### Cel shading
*aka* toon shading
Rendering 3D with flat colours and hard-edged shadows so it looks drawn.
- **Say:** "Cel-shade the 3D object so it matches the flat art."
- **Cast:** a genuine 3D object entering a 2D scene. **Skip:** flat cards; they're already flat.
- **Ours:** a two-tone fill with a hard shadow edge on any extruded prop.
- **Source:** https://en.wikipedia.org/wiki/Cel_shading.

### Isometric
*aka* isometric view, iso
A 3D view with no perspective, where parallel lines stay parallel; the look of pixel-art games and diagrams.
- **Say:** "Go isometric for the street: 30° angles, no vanishing point."
- **Cast:** a design-flavoured map or diorama of the whole world. **Skip:** shots that need a camera move toward the viewer.
- **Ours:** `rotateX(60deg) rotateZ(-45deg)` on the board with no perspective.
- **Source:** https://en.wikipedia.org/wiki/Isometric_video_game_graphics.

### Tilt-shift
*aka* miniature faking, tilt-shift blur
Blurring the top and bottom of a high-angle shot so a real scene looks like a tiny model.
- **Say:** "Tilt-shift the street so the town looks like a toy."
- **Cast:** making a world feel small and precious. **Skip:** eye-level shots; the trick needs a high angle.
- **Ours:** a vertical blur gradient strong at the top and bottom, plus a saturation boost.
- **Source:** https://en.wikipedia.org/wiki/Miniature_faking.
