# Title, overview and navigation

<!--
Everything under a "## name" heading is one piece of text on the page. Edit the text, save, refresh.
Do not rename the "## name" / "### name" headings: the page looks text up by those names.
Formatting: **bold**, *italic*, $math$ (KaTeX), [link](https://...), and plain HTML such as <span class="c-jello">...</span>.
See content/README.md for the full rules.
-->

## title
JELLO

## subtitle
Learning to Loop Diffusion Transformers for Reward Alignment

## expansion
Jointly Evolving Loops via Lamarckian Optimization

## authors
[Leo Zhu](https://leo-lj-zhu.github.io/), [Abhinav Shrivastava](https://abhinavsh.info/), [Anirud Aggarwal](https://www.aniaggarwal.com/)

## venue
Preprint

## links
<!-- Where the buttons under the title point. "#" means the button goes nowhere yet. -->
- paper: paper.pdf
- arxiv: https://arxiv.org/pdf/2612.09015
- code: https://github.com/leo-lj-zhu/jello-code

## overviewHeading
Overview

## overview
<!-- The text beside the animation at the top. Blends the paper's introduction and abstract. -->
Many of the biggest advances in generative modeling have come from spending more computation at inference time. Diffusion transformers (DiTs) do this by denoising iteratively, passing the image through a stack of transformer blocks at every step, yet within each step they run every block only once. Looping blocks adds depth without adding parameters, but DiTs have so far been looped only with hand-crafted schedules or by training from scratch.

We introduce <span class="c-jello">**JELLO (Jointly Evolving Loops via Lamarckian Optimization)**</span>, which learns loop schedules for a pretrained DiT with evolutionary search while training lightweight adapters, and passes each candidate's adapted weights on to its offspring. We use it to align DiTs with human preference proxies. On Scale-RAE DiT-9.8B, JELLO beats Loop Guidance on DPG-Bench (83.85 vs. 82.55) with 75% less compute, and on four of five backbones it outscores every test-time scaling (TTS) sampler on DPG-Bench with 4–5${\times}$ less compute. The learned schedules also combine with reward fine-tuning and test-time scaling, and transfer zero-shot from images to video.

## glossary
<!--
Hover cards on terms in the overview. The "### heading" is the card title; "appearsAs" is the exact phrase in the
overview that becomes hoverable (its first occurrence); the paragraph is the card text.
Add or remove a card by adding or removing a "###" block.
-->

### Loop schedule
- appearsAs: loop schedules

A schedule is a matrix $\mathbf{S}\in\{0,\ldots,L_{\max}\}^{T\times B}$ over $T$ steps; entry $\ell_{t,b}$ counts the additional executions of block $b$ at step $t$. Thus, a block is executed $1+\ell_{t,b}$ times; $\ell_{t,b}=0$ recovers its original single-pass execution.

### Loop Guidance
- appearsAs: Loop Guidance

Dense Token Loop and Loop Guidance repeat a hand-crafted range of blocks in RAE-based models.

### Adapters (NoRA)
- appearsAs: lightweight adapters

We use NoRA adapters on every attention and MLP projection, restricting adaptation to the pretrained weights’ dominant singular subspaces.

### Lamarckian evolution
- appearsAs: Lamarckian Optimization

Survivors keep their adapted weights and pass them to their offspring, so gradient-based improvements accumulate across generations. This is known as Lamarckian evolution.

### Human preference proxies
- appearsAs: human preference proxies

We use ImageReward as the adaptation reward $r$ and HPSv3 as the selection reward $R$.

### DPG-Bench
- appearsAs: DPG-Bench

We evaluate preference alignment with PickScore, prompt following with DPG-Bench, composition with GenEval 2, and video quality with VBench.

### Test-time scaling (TTS)
- appearsAs: test-time scaling (TTS)

Best-of-$N$ and noise search, particle pruning, Feynman–Kac steering, and GLASS all spend compute on selecting among candidates; we compose them with JELLO.

## navigation
<!-- Labels of the section list on the left edge of the page, top to bottom. -->
- top: Title
- abstract: Overview
- samples: Samples
- method: Method
- algorithm: Algorithm
- tables: Tables
- moreSamples: More samples
- videos: Videos
- learnedLoops: Learned loops
- schedules: Schedules
- bibtex: BibTeX
