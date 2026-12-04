# The camera

How the virtual camera moves, and what each move says. In a code film the camera is a transform on the stage group; every move below is a curve on that transform.

### Locked-off shot
*aka* static shot, lock-off, tripod shot
A camera that does not move at all for the whole shot.
- **Say:** "Lock it off. Not even a drift; let the puppet do all the moving."
- **Cast:** deadpan and physical comedy, where camera motion would steal the gag. **Skip:** beats that need energy and the action itself is small.
- **Ours:** the stage transform stays at identity for the beat; trauma and kicks are zero.
- **Source:** Every Frame a Painting on Keaton (https://thefilmstage.com/buster-keaton-and-the-art-of-the-gag).

### Pan and tilt
*aka* pan (left/right), tilt (up/down)
The camera turns on its own axis without moving its position.
- **Say:** "Slow pan right to find the second puppet already sitting there."
- **Cast:** revealing something beside or above, or following a moving subject. **Skip:** a pan that just travels across nothing; cut instead.
- **Ours:** translate the background layer only, with easeInOut over at least one bar so the move reads as a turn, not a slide.
- **Source:** https://en.wikipedia.org/wiki/Panning_(camera).

### Push in
*aka* dolly in, creep in, slow push
The camera moves steadily closer to the subject.
- **Say:** "Slow push in on her face while she realises; 1.0 to 1.15 over two bars."
- **Cast:** a dawning realisation, or tension that should build. **Skip:** constant pushing under every shot; it stops meaning anything.
- **Ours:** scale the stage group about the face from 1 to 1.12 with a linear or gentle easeInOut, never a spring.
- **Source:** https://en.wikipedia.org/wiki/Dolly_shot.

### Pull-back reveal
*aka* pull out, reveal wide, the zoom-out reveal
The camera pulls back to reveal context that recasts what we just saw.
- **Say:** "Pull back to reveal she's typing on a laptop the size of a building."
- **Cast:** the punchline is in the wider context. **Skip:** when the context is already known; there's nothing to reveal.
- **Ours:** start at scale 2.2 on the puppet's hands; spring out to 0.6 in 0.5 s on a beat.
- **Source:** Edgar Wright analysis (https://laughingsquid.com/how-to-do-visual-comedy-an-analysis-of-director-edgar-wrights-humorous-cinematic-styles-and-techniques/).

### Crash zoom
*aka* snap zoom, whip zoom
A very fast zoom into a face or object, often with a whoosh.
- **Say:** "Crash zoom on the bug icon on the downbeat, eight frames, with a whoosh."
- **Cast:** comic emphasis, a sudden realisation, a parody of drama. **Skip:** more than two or three times in a short; it becomes noise.
- **Ours:** scale 1 to 2.6 in 0.12 s with outExpo; land the zoom on a sound hit.
- **Source:** Edgar Wright analysis above; Every Frame a Painting, "Edgar Wright: How to Do Visual Comedy".

### Whip pan
*aka* swish pan, flash pan
A pan so fast the image smears, often used to cut between two places.
- **Say:** "Whip pan from her to the server room and hide the cut inside the blur."
- **Cast:** a fast transition between two places or two characters. **Skip:** when the two places shouldn't feel connected.
- **Ours:** translate the stage 0.13 to 0.3 s with a directional blur; swap scenes at the blur's peak.
- **Source:** https://en.wikipedia.org/wiki/Whip_pan; the motion-film skill's transitions.

### Dolly zoom
*aka* Vertigo effect, zolly, contra-zoom
Moving the camera in while zooming out (or the reverse), so the subject holds size while the background stretches.
- **Say:** "Dolly zoom on her as she realises it's Friday: face holds, background warps away."
- **Cast:** a single moment of vertigo or dread, usually parodied in comedy. **Skip:** anything but that one moment.
- **Ours:** in a 3D-ish stage, scale the background layer up while the puppet layer stays fixed, and widen CSS `perspective` at the same time.
- **Source:** https://en.wikipedia.org/wiki/Dolly_zoom.

### Tracking shot
*aka* truck, travelling shot, follow shot
The camera physically moves alongside a moving subject.
- **Say:** "Track with her as she walks; the background parallaxes past."
- **Cast:** a walk, a chase, or a journey through a space. **Skip:** when a cut would tell the same thing faster.
- **Ours:** keep the puppet at fixed screen x and move the background layers at different speeds.
- **Source:** https://en.wikipedia.org/wiki/Tracking_shot.

### Rack focus
*aka* pull focus, focus pull
Shifting focus from one depth plane to another within a shot.
- **Say:** "Rack focus from the blurred sticky note to her face behind it."
- **Cast:** redirecting attention between foreground and background without a cut. **Skip:** flat 2D staging with no depth; it just looks like a blur effect.
- **Ours:** animate `filter: blur()` from 0 to 6 px on the front layer while the back layer goes 6 to 0.
- **Source:** https://en.wikipedia.org/wiki/Rack_focus.

### Dutch angle
*aka* Dutch tilt, canted angle
Tilting the camera so the horizon is not level.
- **Say:** "Go Dutch 12° when the deploy fails; everything is off-kilter now."
- **Cast:** unease, chaos or parody of a thriller. **Skip:** more than one beat; it loses its edge quickly.
- **Ours:** rotate the stage group 10–15° around the frame centre and counter-scale to hide the corners.
- **Source:** https://en.wikipedia.org/wiki/Dutch_angle.

### Low and high angle
*aka* hero angle (low), worm's eye; bird's eye (high)
Camera below the subject makes it powerful; above makes it small.
- **Say:** "Low angle on the puppet holding the trophy; high angle when she's buried in tickets."
- **Cast:** status shifts between characters. **Skip:** in a flat cut-out world, unless the angle is faked through scale and skew.
- **Ours:** fake a low angle by scaling the puppet up from the feet and dropping the horizon line.
- **Source:** https://en.wikipedia.org/wiki/Low-angle_shot.

### Top shot
*aka* overhead, God's eye, flat lay
Looking straight down at a surface.
- **Say:** "Cut to a top shot of the desk: hands, mug, keyboard, all flat-lay."
- **Cast:** desk work, making things, tidy lists, and quick inserts. **Skip:** emotion; faces are hard to read from above.
- **Ours:** a flat-lay card of props seen from above, with the puppet's drawn hands entering from the bottom edge.
- **Source:** A Wright and Anderson staple; https://en.wikipedia.org/wiki/Bird%27s-eye_view.

### POV shot
*aka* point of view, subjective shot
The camera shows what a character sees.
- **Say:** "Cut to her POV of the inbox, then back to her face."
- **Cast:** to make the audience share a discovery. **Skip:** when we need to see the reaction and the cause together; use a two-shot.
- **Ours:** a screen card framed by a soft vignette, then cut back to the puppet's widening eyes.
- **Source:** https://en.wikipedia.org/wiki/Point-of-view_shot.

### Camera shake
*aka* screen shake, trauma, handheld feel
Jitter on the camera that sells impact or chaos.
- **Say:** "Add trauma on the impact, 0.4, and let it decay over half a second."
- **Cast:** impacts and chaos. **Skip:** calm beats, the sweet line, and anything that must be read.
- **Ours:** `camera()` in `engine.js`: trauma squared drives the offset, so small hits barely move it.
- **Source:** Squirrel Eiserloh, "Math for Game Programmers: Juicing Your Cameras with Math" (GDC 2016); the motion-film skill.

### Long take
*aka* oner, single take
One continuous shot with no cuts for an extended stretch.
- **Say:** "Play the whole meltdown in one take; no cuts, just the camera drifting closer."
- **Cast:** escalation that is funnier unbroken, because the audience can't escape it. **Skip:** in a 40 s piece, anything over about 6 s risks dragging.
- **Ours:** one beat of 4–6 s with a slow push; all comedy comes from the puppet's acting.
- **Source:** https://en.wikipedia.org/wiki/Long_take.

### Crane shot
*aka* jib shot, boom up/down
The camera rises or descends through space, often lifting from a detail to a wide.
- **Say:** "Crane up from her hands to the whole street as the snow starts."
- **Cast:** opening or closing a sequence with scale. **Skip:** dialogue; a crane move pulls attention to itself.
- **Ours:** translate the stage group down while scaling it from 1.6 to 1, so the view rises and widens.
- **Source:** https://en.wikipedia.org/wiki/Crane_shot.

### Shallow focus
*aka* shallow depth of field, bokeh
Only one depth plane is sharp; everything in front and behind is soft.
- **Say:** "Shallow focus on the phone: the room behind it goes soft."
- **Cast:** isolating one object in a crowded frame. **Skip:** a gag that needs both foreground and background readable (stage it in depth instead).
- **Ours:** blur every layer except the subject, 4–8 px by distance.
- **Source:** https://en.wikipedia.org/wiki/Depth_of_field.

### Wide-angle lens
*aka* wide lens, fisheye close-up
A short focal length that exaggerates depth; up close it bulges faces and stretches space.
- **Say:** "Wide-angle close-up: her face bulges toward camera as she leans in."
- **Cast:** comic intensity and leaning-in moments (the Coens and Edgar Wright use it). **Skip:** flattering or calm shots.
- **Ours:** scale the head group 1.15× and the edges of the frame down, or ramp CSS `perspective` low.
- **Source:** https://en.wikipedia.org/wiki/Wide-angle_lens.

### Bullet time
*aka* frozen-time orbit
Action slows nearly to a stop while the camera sweeps around it at normal speed.
- **Say:** "Bullet time on the falling mug: freeze it mid-air and orbit 40°."
- **Cast:** a parody beat or the single peak. **Skip:** anything sincere; it reads as a *Matrix* gag.
- **Ours:** hitStop the puppets' time while the stage `rotateY` keeps running.
- **Source:** https://en.wikipedia.org/wiki/Bullet_time; *The Matrix* (1999).
