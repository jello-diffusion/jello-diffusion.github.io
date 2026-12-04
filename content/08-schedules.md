# Loop schedules explorer

<!--
The facts in the side panel ("Loops at 9 of 20 steps; ...") and the hover readouts are computed from the
schedule data in js/schedules.js and are not listed here.
-->

## heading
Loop schedules

## introduction
Learned loop schedules differ across backbones, and interact with learned adapters.

Select a cell below to explore the learned schedules, or [explore the findings](#sx-findings) on the right side. Flip between the learned looping schedule and the impact each learned adapter has using the toggle below.

## summaries
<!-- The short note at the bottom of the side panel, one per backbone. -->

### PixelUMM
Early steps loop the middle blocks (15–25); late steps switch to a few early blocks (4–10).

### MiniT2I
Loops sparingly (+6% block calls): a middle span at the first step, a few single blocks repeated 3–4× right after, then almost nothing.

### Scale-RAE 2.4B
Loops the back half of the stack for the first five steps, then only the last block or two, repeated up to 4× by the end.

### Scale-RAE 9.8B
Loops a long middle-to-late span for the first four steps, then only scattered single blocks.

### RAEv2
Loops the middle blocks for the first three steps, then a few isolated blocks near either end of the stack.

## panel
- loops: Loops
- adapters: Adapters
- steps: Denoising steps
- blocks: Blocks
- callsWithoutLoops: Calls without loops
- extraCalls: Extra calls from loops
- blockCalls: Block calls
- computeAdded: Compute added by loops

## chart
- view: View:
- loopsView: Loops
- adapterView: Adapter effect
- loopsKey: Times a block runs at a step
- once: once
- adapterKey: Cells: how much a block’s output at that step changes when its adapter is removed
- outlined: outlined: the block loops at that step
- xAxis: Denoising step, noise → image
- yAxis: Block, input → output
- weightAxis: Adapter weight change per block
- weightAxisShort: Weight change
- weightInfo: W: how much a block’s weights changed, ‖ΔW‖/‖W‖ (one adapter per block, shared by all steps)
