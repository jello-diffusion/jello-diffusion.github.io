# Evolutionary search walkthrough and the crossover/mutation playground

## heading
Evolutionary search over loop schedules

## introduction
JELLO uses the NSGA-II algorithm to learn loop schedules. Each generation, candidates get placed on a pareto frontier of compute and image quality, and produce offspring via crossover and mutation.

## labels
- population: Population
- children: Children
- startingPopulation: Generation 0: starting population
- generation: Generation {generation} of {total}
- finished: Finished after {total} generations
- generationTick: gen {generation}

## key
<!-- The colour keys under the cards and under the plot. -->
- runsTwice: runs twice
- threeOrMore: three times or more
- adapters: learned adapters
- population: population
- child: child
- paretoFront: Pareto front
- parentA: parent a
- parentB: parent b

## axes
- cost: block calls
- quality: reward
- queue: Evaluation queue

## phases
<!-- Walkthrough captions stay visible across the snapshots in each phase. -->

### start
- title: Start with a mix of schedules

One candidate starts without loops. The others loop different blocks and steps. All adapters start at zero.

### startingScores
- title: Score the starting population

Measure image quality and count block calls to find the first Pareto front.

### children
- title: Generate new schedules

Pick parents by tournament, cross or mutate their schedules, and discard duplicates. Each new child inherits parent a’s adapter.

### adaptation
- title: Train the child adapters

Train each child’s adapter on its own schedule. The purple bars show the updates.

### scores
- title: Compare parents and children

Score everyone on the same fresh noise seeds and compare image quality against block calls.

### selection
- title: Keep the best trade-offs

Keep candidates from the best Pareto fronts first. When a front doesn’t fit, keep its most widely spaced candidates.

### result
- title: Return the Pareto front

The final front shows the best schedules for different compute budgets.

## playground
<!-- The "Try crossover and mutation" dialog. -->
- button: Try crossover and mutation
- title: Crossover and mutation
- commonGrid: Common step grid
- gridFromA: parent a: 6 steps
- gridFromB: parent b: 5 steps
- cut: Cut
- mutate: Mutate child 1
- parentA: parent a
- parentB: parent b
- child1: child 1: a’s start, b’s end
- child2: child 2: b’s start, a’s end
- blockCalls: block calls
- noEdit: No valid edit of this kind on child 1 right now; try another operator.
- cost: Child 1 now costs {cost} block calls.

## playgroundIntroduction
Parent a has 6 sampling steps, parent b has 5. Choose the common step grid, pick where to cut the flattened schedule, then mutate child 1.

## operators
<!-- Mutation buttons in the playground: "label" is the button text, the paragraph is its hover explanation. -->

### add
- label: add range

Add: at one sampling step, start looping a new contiguous range of blocks (here once, so its blocks run twice). It may not overlap a range that is already there.

### remove
- label: remove range

Remove: delete one looped range at one step. Its blocks go back to a single pass.

### move
- label: move

Move: shift one looped range up or down the stack by one block, keeping its length and repeat count.

### resize
- label: resize

Resize: move one end of a looped range by one block, so the range grows or shrinks by one block.

### repeat
- label: repeat ±1

Repeat: change how many extra times one range runs by one. A range that reaches zero extra passes is deleted; at most eight extra passes are allowed.

### T
- label: steps ±1

Steps: change the number of sampling steps T, then rebuild the schedule on the new grid: each new step copies the loops of the old step nearest in normalized progress (ties go to the earlier step). In the search this follows the local edit with probability 0.25 and changes T by one (or two).

### reset
- label: reset

Reset: undo all edits to child 1.
