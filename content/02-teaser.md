# Teaser: the animated forward pass beside the abstract

## caption
**JELLO learns to loop PixelUMM’s DiT blocks.** At each denoising step, JELLO repeats the forward pass of a DiT block <span class="c-jello">× <i>N</i> times</span> based on a learned schedule. Each of PixelUMM’s 36 <span class="c-muted">pretrained DiT block weights</span> is merged with a <span class="c-adapter">lightweight adapter</span> learned by JELLO alongside the loop schedule.

## narration
<!-- One caption per progress-bar chapter. {last} is the final step number. -->
- Generation starts from pure random noise.
- The noisy image enters PixelUMM’s stack of 36 transformer blocks. Each block has a small adapter trained by JELLO.
- The blocks run from bottom to top. Green blocks run more than once according to the learned schedule.
- The model estimates the clean image, and the sampler moves the noisy input a little closer to that estimate.
- The slightly less noisy image goes back through the stack, producing a sharper estimate.
- The schedule can loop different blocks at each step as the image gets clearer.
- After {last} steps, compare the JELLO image with PixelUMM without loops or adapters, using the same prompt and noise.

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
