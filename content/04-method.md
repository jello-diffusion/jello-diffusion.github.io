# Method

## heading
Method

## introduction
JELLO uses NSGA-II to learn where, when, and how often to loop transformer blocks while adapting pretrained weights to the resulting schedules.
In each generation, JELLO evaluates candidate schedules for computational cost and image quality, then favors candidates with better Pareto ranks when selecting parents for crossover and mutation.
Walk through the full JELLO algorithm below.
