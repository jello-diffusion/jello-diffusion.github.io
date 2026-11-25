// Interactive labels and narration. Edit page headings and prose in index.html.
// Keep placeholders like {generation} where you want the site to insert a value.
// Existing HTML tags provide emphasis and math. Use a backslash to escape a double quote.

window.JELLO_COPY = {
  glossary: {
    lamarckianEvolution: "During the evolutionary search process in Lamarckian evolution, each of the fittest survivors keeps its adapted weights and passes them to its offspring, so gradient-based improvements accumulate across generations.",
    humanPreferenceProxies: "The adaptation reward is used to take gradient steps in JELLO's 'inner loop,' while the selection reward is used for the evolutionary search in the 'outer' loop.",
  },

  // Animated forward pass beside the abstract.
  teaser: {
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

  // Population and genetic algorithm walkthrough.
  geneticAlgorithm: {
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

  // Results section with the side-by-side VBench videos.
  video: {
    sampleLabels: ["First seed", "Second seed"],
  },

};
