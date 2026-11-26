# Teaser: the animated forward pass beside the abstract

<!--
Words in {curly braces} are filled in by the page (numbers or phrases computed from the learned schedule).
Keep them where you want the value to appear.
The per-step subtitles for steps 3 onward ("Steps 4–6: blocks 13–20 run twice.") are generated from the
schedule data in js/teaser.js and are not listed here.
-->

## caption
**JELLO learns to loop PixelUMM’s DiT blocks.** At each denoising step, JELLO repeats the forward pass of a DiT block <span class="c-jello">$\times N$ times</span> based on a learned schedule. Each of PixelUMM’s 36 <span class="c-muted">pretrained DiT block weights</span> is merged with a <span class="c-adapter">lightweight adapter</span> learned by JELLO alongside the loop schedule.

## narration
<!-- The subtitles under the animation, in the order they appear. -->

### noise
Generation starts from pure random noise.

### enter
The noisy image goes into the DiT.

### stack
PixelUMM’s DiT is a stack of 36 transformer blocks.

### adapter
Every block carries a small adapter θ that JELLO trains alongside the loop schedule.

### pass
The blocks run one after another, from the bottom up.

### loop
Green blocks are looped: at this step the learned schedule runs each of them {repetitions}.

### loopRest
{blocks} loop too.

### out
Out comes the model’s estimate of the clean image.

### update
The sampler moves the noisy image a small step toward that estimate, so it is now slightly less noisy.

### step2
Step 2: the slightly less noisy image goes back in, and the pass repeats with a sharper estimate.

### final
After step {steps} the noise is gone: this is the final image.

### compare
Next to it, PixelUMM from the same noise and prompt without loops or adapters.

### stillStep1
<!-- Shown instead of the animation when the visitor's system asks for reduced motion. -->
Step 1: the noisy image (small) goes into the 36 blocks at the bottom, the green blocks run twice, and out comes the model’s estimate of the clean image (large).

## labels
<!-- Small labels drawn on the figure. -->
- noise: random noise
- estimate: estimate of the clean image
- lessNoisy: slightly less noisy
- noisy: noisy image
- noisyAfterStep: noisy image after this step
- final: final image
- blocks: 36 transformer blocks
- adapter: adapter θ on every block, trained by JELLO
- jello: JELLO
- noLoop: No loop

## chapters
<!-- Segments of the progress bar under the animation. {last} is the final step number. -->
- Noise
- Into the DiT
- Forward pass
- Estimate and update
- Step 2
- Steps 3–{last}
- Result
