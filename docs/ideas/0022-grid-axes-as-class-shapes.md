# 0022 · Crossing grid: the axis names become the class shapes

- **Status:** done
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-12-08
- **Spec:** [spec 0022](../../apps/ontology-diagram-editor/docs/specs/0022-grid-axes-as-class-shapes/spec.md)

## Original idea

2026-12-08, first message:

> Pain point:
> At level-1 there is no connection between the Grid and the 
>  - Environment class
>  - PlatformService class.
>
> I am thinking about improvements:
>
> option-1: include the "Environment class" and the "PlatformService class" into the Grid.
>  - the arrows to/from them shall go to/from the Grid
>
> option-2: add extra arrows to/from the grid to/from "Environment class" and the "PlatformService class"
> - in order to represent that the 
> - LAB, DEV, ACC, PRD are instances of Environment class
> - AWS, Databricks, PowerBI, SnowFlake, IDPP are instances of PlatformService
>
> Do you see other options?
> Which one do you recommend?

2026-12-08, second message, after the answer in Q1 and the question in Q2 below:

> Let's go with option 3.
>
> My preference: replace the grey text at the edges with resized grey shapes of "environment class" and "PlatformService class"
>
> The shape of the "PlatformService class" should be 90 degrees rotated.

Context: the grid of the ontology `data/ontology-acme-analytical-platform-b-v1.0`, built by [idea 0021](0021-crossing-grid-dual-view.md). "Option 3" is explained in Q1.

## Q&A log

### 2026-12-08 · idea · Q1
**Asked by:** user
**Q:** Do you see other options? Which one do you recommend?
**Options offered:** free text
**A:** (summary) Today each class appears twice, as grey text at the grid's edge and as a separate box outside, with nothing linking the two. Options compared:
- Option 1, classes in the grid and their arrows on the grid: compact, but changes the meaning. "Each PlatformService is owned by exactly one PlatformTeam" would read as "the platform is owned by a PlatformTeam", which is a different rule (statement 0020: one or more teams).
- Option 2, extra arrows between the grid and the classes: an "is a" arrow from the grid's border says that the platform itself is an Environment. It would have to start at the axis name, and it adds two long arrows.
- Option 3, the axis names are the class shapes (recommended): no duplicates and no extra arrows. Each arrow attaches to its class, not to the grid's border, and keeps its meaning. A class should look like a heading that spans its columns or rows, so that it is not read as another part of the platform. The editor must change.
- Option 4, hide the classes (alternative C of draft statement 0021 of the ontology): cleanest, but loses the "owned by" arrow of PlatformService at levels 1 to 3.
- Option 5, only move the boxes next to their axes: no code, but the names still appear twice and the link is only suggested. At level 1 the boxes stand next to the wrong axes today.

**Effect:** The user chose option 3 (second message). It reverses the answer to Q4 of idea 0021 and FR-7 of [spec 0021](../../apps/ontology-diagram-editor/docs/specs/0021-crossing-grid-dual-view/spec.md): the class shapes stay outside the grid.

### 2026-12-08 · idea · Q2
**Asked by:** Claude
**Q:** [Claude] Shall I capture option 3 as a new idea with `/idea`, using your message as the original wording and this comparison in its Q&A log?
**Options offered:** free text
**A:** "Let's go with option 3." and two preferences, quoted in full above.
**Effect:** This idea was captured. The preferences are input for the spec: resized grey class shapes replace the grey text, and the shape of the row class is rotated by 90 degrees.

### 2026-12-08 · spec · Q3
**Asked by:** Claude
**Q:** [spec · scope] Does this stay a change of the ontology-diagram-editor only, plus the four saved ACME B diagrams (data/ontology-acme-analytical-platform-b-v1.0)? The ontology file, the domain-ai-expert and shared libraries would not change.
**Options offered:**
- Editor + ACME B files (Recommended): The editor changes, and the four ACME B diagrams are opened, tidied and saved, so the committed picture shows the result.
- Editor only: The committed diagrams stay as they are. You open, tidy and save them yourself.

**A:** "Editor + ACME B files (Recommended)"
**Effect:** Scope is the app `ontology-diagram-editor`. The four ACME B layout files are updated with the finished editor.

### 2026-12-08 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] Where exactly should the class shapes Environment and PlatformService sit? Either way each one spans all its columns or rows.
**Options offered:** (each with a sketch)
- Inside the border (Recommended): Where the grey text is today. Compact, and the grid stays one block. The class is inside the platform's frame, although the class itself is not a part of the platform.
- Outside, touching the border: Like tabs on the top and left edge. Shows that the classes are not parts of the platform, and their arrows don't cross the border. The grid needs more room around it.

**A:** "Inside the border (Recommended)"
**Effect:** The class shapes replace the grey text inside the grid's border and span all columns or all rows.

### 2026-12-08 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] Should every grid show its two classes this way, or should the user choose per grid between class shapes in the grid and today's grey text with separate class boxes?
**Options offered:**
- Every grid (Recommended): One way to draw a grid, nothing to choose or store. Existing grids change when they are opened.
- Choice per grid: A switch in the details panel, stored in the layout file. More flexible, but a second way to draw, save and test every grid.

**A:** "Choice per grid"
**Effect:** The details panel of a grid gets a switch between class shapes and grey text. The choice is stored in the layout file.

### 2026-12-08 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] A class can have only one place in the diagram. What if it is already used elsewhere, for example Environment is itself a frame, lies in a frame, or is the column class of another grid?
**Options offered:**
- Keep grey text there (Recommended): The class stays where it is, and this grid shows its name as grey text, as today. The details panel says why. With two grids, the one made first gets the shape.
- Don't allow the grid: A class that is used elsewhere can't be chosen for a grid. No grey text any more, but some grids that work today become impossible.
- Grid takes the class: The class leaves its frame and moves into the grid. The grid always looks the same, but your frame choice is undone.

**A:** "Warn the user about the conflict and don't allow it. The grid shall contain only the grey texts on the edges."
**Effect:** If either class is used elsewhere, class shapes are not allowed for that grid and the user is told why. The grid itself is still allowed and shows grey text on both edges, so the switch covers both directions together.

### 2026-12-08 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] Each grid gets a switch between class shapes and grey text. What should a newly made grid start with, if neither class is used elsewhere?
**Options offered:**
- Class shapes (Recommended): New grids are connected to their classes from the start. Grids already saved keep their grey text until you switch them, so no saved diagram changes by itself.
- Grey text: New grids look as they do today, and you switch each one on when you want it.

**A:** "Class shapes (Recommended)"
**Effect:** New grids start with class shapes. Grids in existing files open with grey text.

### 2026-12-08 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] Environment is already drawn as a class shape in the grid, and you then want to make it a frame or put it into one. What should happen at the same level?
**Options offered:**
- Block with a reason (Recommended): The frame action is disabled and says that the class is in the grid. You first switch the grid to grey text. This is how LAB or AWS behave in a grid today.
- Switch grid to text: The frame action works, the grid goes back to grey text on both edges, and a message says so. One step less, but the grid changes as a side effect.

**A:** "Block with a reason (Recommended)"
**Effect:** A class shown in a grid can't be a frame, a grid or a member of a frame; the panel gives the reason.

### 2026-12-08 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] What should happen to arrows between a class shape in the grid and the platform or its columns and rows? Example: a future rule 'every Environment is part of the platform' would be an arrow from Environment to the frame around it.
**Options offered:**
- Hide only those to platform (Recommended): Links between the class and the platform are hidden and listed in words in the panel, as for frames and their members. Other arrows stay, for example from PlatformService to LAB or between the two classes.
- Draw all of them: Only the 'a' (is an instance of) arrows stay hidden. Nothing else is lost from the picture, but short arrows run from the class to the border around it.

**A:** "Hide only those to platform (Recommended)"
**Effect:** Links between a class in the grid and the owner are hidden and listed in the panel. All other arrows of the class stay and attach to its shape.

### 2026-12-08 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] Which text should the class shapes in the grid show? A normal class box has two lines: the name, and a smaller line with its type.
**Options offered:** (each with a sketch)
- Name only (Recommended): A slim grey bar in the colours and font of a class box. Takes little room from the grid; the colour still says that it is a class.
- Both lines: The same content as a normal class box. The strips at the top and left become about twice as thick.

**A:** "Both lines"
**Effect:** A class shape in the grid shows the same two text lines as a normal class box.

### 2026-12-08 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] A grid made at level 1 also applies at levels 2 to 4. Suppose Environment is free at level 1 but lies in a frame that you made at level 3, and you switch the level 1 grid to class shapes. What should happen?
**Options offered:**
- Don't allow it (Recommended): The switch is disabled and names the frame and level 3. This follows your rule for conflicts, and no frame is lost. You first take Environment out of the frame at level 3.
- Level 1 wins: Environment leaves the frame at level 3 and a message says so. This is how conflicts about columns and rows are solved today (spec 0021).

**A:** "Don't allow it (Recommended)"
**Effect:** Class shapes are allowed only if both classes are free at the grid's level and at every more detailed level. No frame choice is ever removed because of a class shape.

### 2026-12-08 · spec · Q12
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0022 (class shapes as headings of the crossing grid, ontology-diagram-editor only)? Must-haves: Environment spans the columns at the top and PlatformService spans the rows at the left, turned by 90°, both inside the border with both text lines. Their arrows attach to them. One switch per grid, class shapes or grey text, new grids start with shapes and saved ones keep grey text. If a class is used elsewhere at any affected level, shapes are not allowed and the reason is shown. Copy for draw.io includes them, and the ACME B diagrams are updated. Details I decided: the switch covers both directions together; the turned text reads from bottom to top; dragging a class shape moves the whole grid; a class shape copied alone is not turned. There are no open questions. To change something, type it under Other.
**Options offered:**
- Approve: The spec becomes approved, the idea becomes specified and both indexes are updated. Next step: /plan 0022 in a fresh session.
- Not yet: The spec stays a draft and you tell me what to change.

**A:** "Approve"
**Effect:** Spec 0022 is approved, with the four details as written.

### 2026-12-08 · plan · Q13
**Asked by:** Claude
**Q:** [plan · spec change] Spec 0022 contradicts itself in one place. AC-16 says that only tests about grey text or class shapes outside the grid may change. But storing the new choice safely needs layout file version 5 (an older editor would otherwise silently delete the choice), and a few existing tests expect version 4 to be the newest. The test design guides also need the new heading values. May I widen AC-16 to allow these two changes?
**Options offered:**
- Widen AC-16 (Recommended): AC-16 also allows changed expectations about the newest file version, and the new values in the test design guides. All other existing tests stay as they are.
- Keep AC-16, stay on v4: No new file version. An older editor would open such a file, report both classes as new and lose the choice when it saves. I would change the plan and ADR-1016.

**A:** "Widen AC-16 (Recommended)"
**Effect:** AC-16 of the spec is widened by these two changes. The layout file gets version 5 (ADR-1016).

### 2026-12-08 · plan · Q14
**Asked by:** Claude
**Q:** [plan · approval] Do you approve plan 0022 (apps/ontology-diagram-editor/docs/specs/0022-grid-axes-as-class-shapes/plan.md, 11 tasks) with ADR-1016 (file version 5) and ADR-1017 (class shapes are arranged in the grid like its columns and rows)? Details I decided: the switch is two radio buttons, 'Class shapes' and 'Grey text'. Switching to grey text never shrinks the grid. If undo or redo at level 3 would put a class into a frame after level 1 has made it a class shape of a grid, that entry is left out with a message, so level 1 never changes. In ACME B, PlatformTeam moves to the left of the grid, so the 'owned by only' arrow doesn't cross it. You check pictures in T6 and T10.
**Options offered:**
- Approve: The plan becomes approved, both ADRs accepted, the idea planned, and the indexes are updated. Next step: /implement 0022 in a fresh session.
- Not yet: The plan stays a draft and you tell me what to change.

**A:** "Approve"
**Effect:** Plan 0022 is approved, with the details as written. ADR-1016 and ADR-1017 are accepted, and ADR-1016 supersedes ADR-1014.

### 2026-12-08 · implement · Q15
**Asked by:** Claude
**Q:** [implement · T6 picture check] Do the class shapes in the grid look right? (Two pictures: the small example, and ACME B level 1 with its shapes not yet moved.) The strips are 39 px thick (6 px above and below the two text lines) and 8 px away from the columns and rows.
**Options offered:**
- Looks right: Keep the design guide values heading.paddingY 6 and heading.gap 8.
- Thicker strips: paddingY 10: 47 px, close to the 50 px of a normal class box.
- More distance: gap 16 between the class shapes and the bars, the same as between two bars.

**A:** "Looks right"
**Effect:** The design guide keeps `heading: { paddingY: 6, gap: 8 }`.

### 2026-12-08 · implement · Q16
**Asked by:** Claude
**Q:** [implement · spec change] AC-16 of spec 0022 lists which existing tests may change. The approved plan replaces the internal function whyNoBar with usedAs, and one existing test (model/grid-choices.test.ts, 'says why a part is no bar') calls it by name. I changed that test to the new name and result format; it still checks the same facts, plus the level. May I widen AC-16 to allow tests that call a function the plan replaces?
**Options offered:**
- Widen AC-16 (Recommended): AC-16 also allows adapting tests to the renamed function. What they check stays the same.
- Keep AC-16: I restore the old test and keep whyNoBar as a small wrapper around usedAs, against the plan.

**A:** "Widen AC-16 (Recommended)"
**Effect:** AC-16 of the spec also allows adapting tests that call a function the plan replaces, if they still check the same facts.

### 2026-12-08 · implement · Q17
**Asked by:** Claude
**Q:** [implement · T10 picture check] Do you accept the new ACME B diagrams and the new screenshot baseline? Environment and PlatformService are now headings in the platform's grid at all four levels, PlatformTeam is left of the grid, and nothing overlaps.
**Options offered:**
- Accept all: keep the four saved layout files and make the picture the new baseline of the grid screenshot test.
- Accept baseline only: the look of the grid is right, but shapes at one or more levels should be placed differently.
- Change the look: something about the headings themselves should change.

**A:** "Accept all"
**Effect:** The four layout files of ACME B and the new baseline of `grid.spec.ts` stay as shown (AC-2, AC-15).
