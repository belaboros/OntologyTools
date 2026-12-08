# 0021 · Crossing grid: draw one whole split two ways

- **Status:** done
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-12-07
- **Spec:** [spec 0021](../../apps/ontology-diagram-editor/docs/specs/0021-crossing-grid-dual-view/spec.md)

## Original idea

> Create a visualization option to represent dual view Option A from /Users/belaboros/_LOCAL_WORK/my_github/OntologyTools/docs/research/05_PlatformDualViewOptions/Platform Dual View Options.html

Research: [Platform Dual View Options](../research/05_PlatformDualViewOptions/Platform%20Dual%20View%20Options.html), option A, "Crossing grid".

## Q&A log

### 2026-12-07 · spec · Q1
**Asked by:** Claude
**Q:** [spec · scope] Where should the crossing grid live? Today the ontology-diagram-editor draws shapes, arrows and frames, and stores the user's picture choices in the layout files (spec 0019).
**Options offered:**
- Diagram editor (Recommended): A new way to draw a frame inside the existing diagram. Only ontology-diagram-editor changes; the grid is stored in the layout files and the ontology is not touched.
- Separate view in the editor: Same app, but the grid opens as its own picture beside the diagram, without the other shapes and arrows.
- Standalone generator: A new tool that reads an ontology and writes an SVG or HTML picture of the grid, for slides and documents.

**A:** "Diagram editor (Recommended)"
**Effect:** Scope is the app `ontology-diagram-editor`. The grid is a way to draw a frame in the diagram, stored in the layout files.

### 2026-12-07 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] What should a dot at a crossing mean? In the research sketch every crossing has a dot ("this service is exposed via this environment"), but the ACME B ontology has no link between a PlatformService and an Environment yet.
**Options offered:**
- Only stated links (Recommended): A dot appears where the ontology links the row and the column. ACME B would show a grid without dots until you add such a statement. The picture never claims more than the ontology.
- Every crossing: Always draw all dots, as in the sketch. Looks complete today, but shows 12 facts the ontology does not contain.
- User's choice per grid: The user switches between no dots, stated links and every crossing. More flexible, more to build and to explain.
- No dots: Only the crossing bars. Simplest, but the bars may look like a layer on top of the columns.

**A:** "Only stated links (Recommended)"
**Effect:** A dot is drawn only where the ontology links the row and the column. The ACME B grid has no dots for now.

### 2026-12-07 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the editor know which parts are columns and which are rows, for example LAB, DEV, ACC, PRD as columns and PS-A, PS-B, PS-C as rows?
**Options offered:**
- Pick two classes (Recommended): The user picks a class for the columns (Environment) and one for the rows (PlatformService). The parts of the platform that are instances of each class fill the grid.
- Tick each part: The user sets each linked shape to column, row or not in the grid, as with the member checkboxes of frames. Works for any shapes, also without classes.
- Detect automatically: The editor finds a whole whose parts fall into two classes and offers the grid by itself. Least work for the user, but it can guess wrong.

**A:** "Pick two classes (Recommended)"
**Effect:** The user chooses a column class and a row class. The whole's parts that are instances of each class fill the grid.

### 2026-12-07 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] When the grid shows LAB, DEV, ACC, PRD and PS-A, PS-B, PS-C, what should happen to the two class shapes Environment and PlatformService and the seven "a" (is an instance of) arrows that would point at them from the bars?
**Options offered:**
- Hide arrows, keep classes (Recommended): The seven arrows disappear, because the grid names both classes at its top and left edge. The class shapes stay outside the grid, so their other arrows (subclass, properties) stay visible.
- Keep arrows and classes: Only the consistsOf arrows disappear. Nothing else is hidden, but seven arrows run from the bars to the classes.
- Hide arrows and classes: The classes exist only as the grid's axis names. The cleanest picture, but any other arrow of these classes needs a new place to attach.

**A:** "Hide arrows, keep classes (Recommended)"
**Effect:** The type arrows from the bars to the two chosen classes are hidden, the grid names both classes at its edges, and the class shapes stay outside.

### 2026-12-07 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] If the ontology later gets a new PlatformService PS-D that is part of the platform, should it appear in the grid by itself? Frames never add shapes by themselves (spec 0019), but for the grid you pick classes, not single shapes.
**Options offered:**
- Yes, automatically (Recommended): PS-D becomes a new last row and the grid grows. The grid always shows all the visible parts of both classes, so it is never silently incomplete.
- No, the user adds it: PS-D is drawn outside with its arrows until the user adds it. Consistent with frames, but the grid can look complete when it is not.

**A:** "Yes, automatically (Recommended)"
**Effect:** New parts of the chosen classes join the grid as the last column or row. This differs on purpose from frames (spec 0019 FR-12).

### 2026-12-07 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] In which order should the columns and rows appear? For environments the order carries meaning: LAB, DEV, ACC, PRD.
**Options offered:**
- Ontology order, user can change (Recommended): Starts with the order of the class's closed list (oneOf), otherwise the order in the file. The user can move a column or row earlier or later; the order is saved in the layout file.
- Ontology order only: Same start order, but not changeable in the diagram. Less to build; to change the picture you would edit the ontology.
- Alphabetical, user can change: Starts as ACC, DEV, LAB, PRD, and the user always has to sort the environments by hand once.

**A:** "Ontology order, user can change (Recommended)"
**Effect:** Start order from `owl:oneOf`, otherwise from the file; the user can reorder, and the order is saved in the layout file.

### 2026-12-07 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] Which links between a row and a column count for a dot, and what happens to their arrows? Example: a future statement "PS-A is exposed via LAB".
**Options offered:**
- Any link, arrow becomes dot (Recommended): Every stated fact between the two, in either direction, gives one dot and its arrow is hidden. Selecting the dot lists the facts behind it.
- One chosen property: The user picks the property that the dots stand for, for example exposedVia, and the grid names it. Links with other properties stay arrows across the grid.

**A:** "Any link, arrow becomes dot (Recommended)"
**Effect:** Any stated fact between a row and a column, in either direction, gives one dot; its arrow is hidden, and selecting the dot lists the facts.

### 2026-12-07 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] The editor has four levels of detail, each with its own layout file. If you make the grid at level 1, what should levels 2 to 4 show?
**Options offered:**
- Same grid, as frames do (Recommended): The grid also applies at every more detailed level, with the same classes and order, and can be removed only where it was made. Position and size stay separate per level. Parts visible only at a detailed level join there.
- Separate per level: Each level has its own grid or none. You could show the grid at level 1 and the plain shapes and arrows at level 3, but must make it again at each level where you want it.

**A:** "Same grid, as frames do (Recommended)"
**Effect:** Grids are inherited by the more detailed levels like frames (spec 0019 FR-7); classes and order are changed only at the level where the grid was made.

### 2026-12-07 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the bars behave when the user drags or resizes? In a frame, every shape inside can be moved freely.
**Options offered:**
- Grid moves as one block (Recommended): Dragging anywhere moves the whole grid; resizing the grid spreads all columns and rows evenly. A bar can be selected, but not moved or resized alone, so the crossings always stay aligned.
- Bars resizable too: As above, but the user can also make single columns wider or rows taller. More freedom, more sizes to store and test.

**A:** "Grid moves as one block (Recommended)"
**Effect:** The grid is moved and resized as a whole; bars are selectable but have no position or size of their own.

### 2026-12-07 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] Should "Copy for draw.io" also copy the grid? It copies shapes, arrows and frames today.
**Options offered:**
- Yes, as native shapes (Recommended): The grid arrives in draw.io as a container with bars, names and dots that can be edited there. Useful for slides, and Copy stays complete for every diagram.
- Not in this version: Copy leaves the grid out and says so in its message. Faster to deliver, but a diagram with a grid can't be copied completely.

**A:** "Yes, as native shapes (Recommended)"
**Effect:** Copying the grid to draw.io is a requirement.

### 2026-12-07 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] Should this work also put the grid into the saved diagrams of the ACME B ontology (data/ontology-acme-analytical-platform-b-v1.0), as spec 0019 did with the frames in ACME v4.0?
**Options offered:**
- Yes, made at level 1 (Recommended): The layout files show the AcmeAnalyticalPlatform as a grid of 4 Environments and 3 PlatformServices, without dots. The ontology file does not change.
- No, only the feature: The layout files stay as they are. You make the grid yourself in the editor.

**A:** "Yes, made at level 1 (Recommended)"
**Effect:** The ACME B layout files get the grid, made at level 1. The ontology file does not change.

### 2026-12-07 · spec · Q12
**Asked by:** Claude
**Q:** [spec · clarifying question] Which colours should the bars have? In the editor, colour shows the kind of shape: every individual is teal. LAB and PS-A are both individuals, but the sketch draws columns teal and rows ochre so that the two splits are easy to tell apart.
**Options offered:**
- Teal columns, ochre rows (Recommended): As in the sketch. The colours are set in the design guide file and used only inside grids; plain shapes keep theirs. Ochre then means "row of a grid", not a new kind of shape.
- Teal for both: Keeps the rule that individuals are teal. Columns and rows differ only by direction and a lighter or darker tint, so the two splits stand out less.

**A:** "Teal for both"
**Effect:** Columns and rows are both teal, as every individual. They differ by direction and tint, set in the design guide.

### 2026-12-07 · spec · Q13
**Asked by:** Claude
**Q:** [spec · clarifying question] What if the platform also has parts that belong to neither class, for example a future part "Support desk" that is no Environment and no PlatformService?
**Options offered:**
- Outside, with its arrow (Recommended): It stays a normal shape outside the grid, with its consistsOf arrow from the grid's border. The grid holds only columns and rows, and no part gets lost.
- In a strip inside the grid: The grid gets an extra area for other parts, chosen with checkboxes as in frames. All parts are inside the platform, but the picture and the editing are more complex.

**A:** "Outside, with its arrow (Recommended)"
**Effect:** Parts of neither class stay plain shapes outside, with their arrows to the grid's border.

### 2026-12-07 · spec · Q14
**Asked by:** Claude
**Q:** [spec · clarifying question] Can grids and frames be combined? Example: a frame "ACME corporation" that contains the platform grid.
**Options offered:**
- Grid inside a frame only (Recommended): A grid can be a member of a frame like any other shape. The bars themselves stay plain: a column or row can't be a frame or a grid.
- No combination: A grid always stands on its own. Slightly simpler, but a grid could not become part of a bigger frame later.

**A:** "Grid inside a frame only (Recommended)"
**Effect:** A grid can be a member of a frame. A bar can't be a frame or a grid.

### 2026-12-07 · spec · Q15
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0021 (crossing grid in the ontology-diagram-editor)? It includes four details I decided: any link to the whole makes an instance of the two classes a bar, not only consistsOf; a part in both classes is a column; a part already in a frame at the same or a less detailed level stays there; the class with the most parts is preselected for the columns. To change something, type it under Other.
**Options offered:**
- Approve: The spec becomes approved, the idea becomes specified and both indexes are updated. Next step: /plan 0021 in a fresh session.
- Only consistsOf-like links: Change one detail first: the user also picks the property that makes something a part, for example consistsOf. Other links to the whole stay arrows. I then update the spec and ask again.
- Not yet: The spec stays a draft and you tell me what to change.

**A:** "Approve"
**Effect:** Spec 0021 is approved, with the four details as written.

### 2026-12-07 · plan · Q16
**Asked by:** Claude
**Q:** [plan · spec conflict] Where should a new part appear if you never changed the order of the grid yourself? Example: you add an environment SIT to the closed list between DEV and ACC. Spec 0021 FR-8 says a new part is always last; FR-9 says an unchanged order follows the ontology, which puts SIT third. Once you have reordered a direction by hand, new parts come last in either case.
**Options offered:**
- Ontology's place (Recommended): LAB, DEV, SIT, ACC, PRD. The grid follows the ontology until you reorder it by hand. The file stores an order only if you changed it. FR-8 gets this exception.
- Always last: LAB, DEV, ACC, PRD, SIT. Existing columns never change places, but the order must then always be stored, and you move SIT by hand. FR-9 and FR-15 change: the ontology's order counts only when the grid is made.

**A:** "Ontology's place (Recommended)"
**Effect:** Spec 0021 FR-8, FR-9 and AC-8 now say that a new part takes its place in the ontology's order, and comes last only in a direction the user has reordered.

### 2026-12-07 · plan · Q17
**Asked by:** Claude
**Q:** [plan · approval] Do you approve plan 0021 (crossing grid, 13 tasks) with its two decisions, ADR-1014 and ADR-1015? In short: a grid is built as a special frame, so moving, nesting and undo reuse existing code. Column and row positions are always computed, never stored. Layout files become version 4; older ones still open, but an older editor ignores the new files. Details I decided: the row class name is written vertically at the left edge, rows are partly transparent over the columns, a shape can't be its own column or row class, and design guides must have a new 'grid' section or the editor won't start. To change something, type it under Other.
**Options offered:**
- Approve: The plan becomes approved, both ADRs accepted (ADR-1014 replaces ADR-1012), the idea planned, and the indexes are updated. Next step: /implement 0021 in a fresh session.
- Not yet: Plan and ADRs stay drafts and you tell me what to change.

**A:** "Approve"
**Effect:** Plan 0021 is approved, ADR-1014 and ADR-1015 are accepted, and ADR-1012 is superseded by ADR-1014.

### 2026-12-07 · implement · Q18
**Asked by:** Claude
**Q:** [implement · picture check] Task T8 of spec 0021 needs you to check how the crossing grid looks. Please open the picture: the grid W has columns c1 and c2, rows r1 to r3, two dots (r1 × c1 and r3 × c2) and one arrow from r1 to X. Are the look and the design guide values right?
**Options offered:**
- Good as it is (Recommended): Keep the proposed values: pale teal columns, darker see-through rows, 7 px dots with a white ring, small grey class names.
- Columns show more: Make the rows more see-through (fill opacity 0.75 to about 0.55), so the columns are easier to follow behind them.
- Stronger class names: Make the names of the column and row class larger (11 to 13) so they are easier to read at the edges.

**A:** "Good as it is (Recommended)"
**Effect:** The values of `shapes.grid` in the design guide stay as proposed in the plan.

### 2026-12-08 · implement · Q19
**Asked by:** Claude
**Q:** [implement · picture check] Task T12 of spec 0021 needs you to check the ACME B diagram (screenshots of all four levels). The platform is now a grid at all four levels: columns LAB, DEV, ACC, PRD, rows PS-A, PS-B, PS-C, no dots. The 7 individuals that stood between the two class shapes and the platform are now inside the grid, so about 330 px above the grid are empty. Is the diagram right, and may the picture of the grid alone become the baseline of the screenshot test?
**Options offered:**
- Good, but close the gap (Recommended): Accept the baseline. I move the grid up by 230 px at every level with the editor, so it stands 100 px below the two class shapes, and save again.
- Good as it is: Accept the baseline and keep the layout files as they are now, with the empty space above the grid.
- Not yet: The baseline is not accepted and you tell me what to change.

**A:** "Good as it is"
**Effect:** The screenshot `acme-b-grid-chromium-darwin.png` is the baseline of AC-3, and the four layout files of ACME B stay as the editor saved them.
