// Edit the text inside quotes, then save and refresh the website.
// Keep placeholders like {generation} where you want the site to insert a value.
// Existing HTML tags provide emphasis and math. Use a backslash to escape a double quote.

window.JELLO_COPY = {
  // Title and abstract.
  home: {
    title: "JELLO",
    subtitle: "Learning to Loop Diffusion Transformers for Reward Alignment",
    expansion: "Jointly Evolving Loops via Lamarckian Optimization",
    authors: "Leo Zhu, Abhinav Shrivastava, Anirud Aggarwal",
    venue: "Preprint",
    abstract: "Diffusion transformers (DiTs) generate images and videos by spending test-time compute on iterative denoising, yet execute each transformer block only once per denoising step. Recent work loops DiT blocks to increase effective depth without adding parameters, but relies on hand-crafted loop schedules at inference or requires training from scratch with fixed loops. Learning to loop a pretrained DiT poses a joint optimization problem: deciding which blocks to repeat, when, and how often, while adapting weights not trained to loop. We introduce <span class=\"c-jello\"><strong>JELLO (Jointly Evolving Loops via Lamarckian Optimization)</strong></span>, which couples evolutionary search over loop schedules with lightweight adapter training, with offspring inheriting their parents’ adapted weights. We use JELLO to align pretrained DiTs with human preference proxies, improving visual quality and reducing artifacts and compositional errors. Across five latent- and pixel-space backbones, JELLO improves preference scores and prompt following; on Scale-RAE DiT-9.8B, it outscores Loop Guidance on DPG-Bench (83.85 vs. 82.55) with 75% less inference compute. JELLO likewise outscores every test-time scaling (TTS) sampler on DPG-Bench with up to 5<span class=\"m\">{\\times}</span> less compute on four of five backbones. Learned schedules also compose with reward fine-tuning and test-time scaling, and transfer zero-shot to video generation on PixelUMM, establishing looping as a learnable axis of computation even in DiTs never trained to loop.",
  },

  // Animated forward pass beside the abstract.
  teaser: {
    caption: "<strong>JELLO learns to loop PixelUMM’s DiT blocks.</strong> At each denoising step, JELLO repeats the forward pass of a DiT block <span class=\"c-jello\"><span class=\"m\">\\times N</span> times</span> based on a learned schedule. Each of PixelUMM’s 36 <span class=\"c-muted\">pretrained DiT block weights</span> is merged with a <span class=\"c-adapter\">lightweight adapter</span> learned by JELLO alongside the loop schedule.",
    narration: {
      noise: "Generation starts from pure random noise.",
      enter: "The noisy image goes into the DiT.",
      stack: "PixelUMM’s DiT is a stack of 36 transformer blocks.",
      adapter: "Every block carries a small adapter θ that JELLO trains alongside the loop schedule.",
      pass: "The blocks run one after another, from the bottom up.",
      out: "Out comes the model’s estimate of the clean image.",
      update: "The sampler moves the noisy image a small step toward that estimate, so it is now slightly less noisy.",
      step2: "Step 2: the slightly less noisy image goes back in, and the pass repeats with a sharper estimate.",
      compare: "Next to it, PixelUMM from the same noise and prompt without loops or adapters.",
      loop: "Green blocks are looped: at this step the learned schedule runs each of them {repetitions}.",
      loopRest: "{blocks} loop too.",
      final: "After step {steps} the noise is gone: this is the final image.",
      stillStep1: "Step 1: the noisy image (small) goes into the 36 blocks at the bottom, the green blocks run twice, and out comes the model’s estimate of the clean image (large).",
    },
  },

  samples: {
    heading: "Qualitative results by backbone",
    caption: "Each two-image pair shares a prompt and seed. Each column compares a no-loop baseline with its JELLO-adapted counterpart. JELLO improves structural coherence, reducing extra faces and malformed objects, while enhancing color vibrancy, lighting, and fine detail. For example, JELLO reduces grain in PixelUMM + EAM and removes extra faces in Scale-RAE + EAM and RAEv2 + EAM. In MiniT2I and RAEv2, JELLO improves composition significantly, and demonstrates reduced blurring throughout. Top-left corner denotes DiT block calls per image (summed over <span class=\"m\">n{=}4</span> particles for PSP).",
  },

  method: {
    heading: "Method",
    introduction: "Rather than prescribing a fixed looping strategy, JELLO searches over the denoising process, finding Pareto-efficient placements of loops across steps, blocks, and their repetition counts. Through this, JELLO learns where, when, and how often to loop transformer blocks, while adapting pretrained weights to the resulting schedule.",
  },

  // Population and genetic algorithm walkthrough.
  geneticAlgorithm: {
    heading: "Evolutionary search over loop schedules",
    introduction: "JELLO uses the NSGA-II algorithm to learn loop schedules. Each generation, candidates get placed on a pareto frontier of compute and image quality, and produce offspring via crossover and mutation.",
    populationLabel: "Population",
    childrenLabel: "Children",
    startingPopulation: "Generation 0: starting population",

    // Step titles in playback order. Each title is paired with the current frame’s explanation.
    stepTitles: [
      "Start with a mix of schedules",
      "Score the starting population",
      "Draw fresh noise seeds",
      "Pick two parents by tournament",
      "Cross and mutate their schedules",
      "Keep new children, with parent a’s adapter",
      "Train each child’s adapter briefly",
      "Score everyone, keep the best trade-offs",
      "Return the Pareto front",
    ],

    notes: {
      start: "{baseline} starts without loops. The other candidates start with loops at different blocks and steps. All adapters start at zero.",
      startingScores: "Score each starting schedule on image quality and count its block calls. The candidates on the first Pareto front are {front}.",
      newGeneration: "Draw fresh noise seeds. Use the same seeds to score parents and children.",
      tournament: "Draw three candidates for each parent. {parentA}. {parentB}.",
      noCrossover: "Copy parent a ({parentA}) into child 1 and parent b ({parentB}) into child 2.",
      crossover: "Cross parents a and b.{resampling} Flatten both schedules, then cut and recombine them to make child 1 and child 2.",
      children: "{newChildren}{duplicates}",
      adaptation: "Train each child’s adapter using its own schedule. The purple bars show the updates.",
      scores: "Score parents and children on the same noise seeds. The line connects the best trade-offs between image quality and block calls.",
      selection: "Keep candidates from the best Pareto fronts first.{tieBreak}",
      survivors: "The survivors keep their schedules and adapters.",
      result: "The final Pareto front shows the best schedules for different compute budgets ({front}).",
    },
  },

  results: {
    heading: "Pareto Frontier",
    tradeOffIntroduction: "JELLO improves DPG-Bench and PickScore over hand-crafted looping methods on all three RAE backbones.",
    galleryHeading: "Qualitative samples over uncurated prompts, with zoomed in details",
    dimensionsHeading: "What do learned loops contribute?",
  },

  // Results section with the side-by-side VBench videos.
  video: {
    heading: "Zero-shot transfer from images to video",
    introduction: "Compared with a 32-step no-loop baseline (1152 block calls, 2.5% more than JELLO), JELLO improves subject consistency by 1.46 points, aesthetic quality by 1.74, and imaging quality by 3.65, while reducing dynamic degree by 7.78. Overall VBench increases from 81.92 to 82.29.",
    sampleLabels: ["First seed", "Second seed"],
  },

  schedules: {
    heading: "Loop schedules",
    introduction: "Learned loop schedules differ across backbones, and interact with learned adapters",
  },

  bibtex: {
    placeholder: "Placeholder entry: the final BibTeX arrives with the arXiv version.",
  },
};
