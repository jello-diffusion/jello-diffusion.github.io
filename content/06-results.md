# Results: trade-off chart, tables, more samples, and what learned loops contribute

<!-- The table numbers come from the paper (shared/paper.js). Numbers in the text below are from the paper's
Sec. 4 and the chart data (shared/data.js); keep them in sync if the paper changes. -->

## heading
<!-- Also the label of this section in the left-hand navigation. -->
Pareto Frontier

## tradeOffIntroduction
From its cheapest setting upward, JELLO matches or beats every baseline at equal or lower compute on DPG-Bench and HPSv3, on all five backbones, and on GenEval 2 with only marginal exceptions. On Scale-RAE DiT-9.8B it outscores Loop Guidance on DPG-Bench (83.85 vs. 82.55) with 75% less compute.

## tradeOffNote
Each line is one method family’s Pareto frontier; faded dots are dominated.

## tradeOffAxis
Compute per image (TMACs, log scale) ↓

## tablesHeading
Tables

## tablesIntroduction
<!-- Replaces the caption that used to change with each backbone tab. -->
Learned loops gain more than extra denoising steps do: on MiniT2I, JELLO lifts DPG-Bench from 82.21 to 84.28 and HPSv3 from 8.45 to 10.59 against a no-loop baseline with slightly more compute.
PixelUMM and MiniT2I B/16 (including its MeanFlow variant) are evaluated at 512×512, while both Scale-RAE models generate at 224×224 and RAEv2 at 256×256.

## videoTableCaption
<!-- Caption of the video table under the videos. -->
**Text-to-video** on PixelUMM (VBench; $176{\times}320$ px, 4 s, 24 fps). JELLO is trained on images only.

## tableLabels
- changeVsNoLoop: Show change vs. no loop
- paperOrder: Reset to Paper order

## galleryHeading
Qualitative samples over uncurated prompts

## galleryIntroduction
Every method on the same 24 uncurated prompts with the same seed in every column. Select any image to open a synchronized zoom comparison.

## dimensionsHeading
What do learned loops contribute?

## dimensionsIntroduction
JELLO learns loops and trains adapters at the same time. These comparisons separate the two, and test whether learned loops still help on top of reward fine-tuning and test-time scaling.

## comparisons
<!--
One subsection per comparison, in this order. "heading" is the subsection title, the paragraphs are its text.
Do not rename the ### names (abl, eam, tts): they pick which chart is drawn.
-->

### abl
- heading: Contribution of learned loops

Training the same adapters without loops raises DPG-Bench on four of five backbones. JELLO beats this control on all five, at slightly lower compute, so the loops add something the adapters alone do not.

### eam
- heading: Comparison with Efficient Adjoint Matching

Learned loops add to Efficient Adjoint Matching (EAM): at equal or fewer block calls, EAM + JELLO beats EAM on DPG-Bench, HPSv3 and PickScore on all five backbones.

### tts
- heading: Combining learned loops with test-time scaling

Swapping the no-loop model for JELLO improves DPG-Bench and PickScore for every test-time scaling sampler on all five backbones.
