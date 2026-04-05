import { computed, Injectable, signal } from '@angular/core';

interface Recipe {
  name: string;
  feeds: number;
  req: Record<string, number>;
}

interface PlanEntry {
  name: string;
  qty: number;
  feeds: number;
}

interface Result {
  plan: PlanEntry[];
  totalFed: number;
  leftovers: Record<string, number>;
}

@Injectable({ providedIn: 'root' })
export class FoodService {
  readonly inventory = signal<Record<string, number>>({
    meat: 6,
    tomato: 6,
    cheese: 8,
    dough: 10,
    lettuce: 3,
    cucumber: 2,
    olives: 2,
  });

  private readonly recipes: Recipe[] = [
    { name: 'Pizza', feeds: 4, req: { dough: 3, tomato: 2, cheese: 3, olives: 1 } },
    { name: 'Salad', feeds: 3, req: { lettuce: 2, tomato: 2, cucumber: 1, cheese: 2, olives: 1 } },
    { name: 'Pasta', feeds: 2, req: { dough: 2, tomato: 1, cheese: 2, meat: 1 } },
    { name: 'Pie', feeds: 1, req: { dough: 2, meat: 2 } },
    { name: 'Burger', feeds: 1, req: { dough: 1, meat: 1, lettuce: 1, tomato: 1, cheese: 1 } },
    { name: 'Sandwich', feeds: 1, req: { dough: 1, cucumber: 1 } },
  ];

  readonly calculation = computed(() => {
    return this.solve(this.inventory());
  });

  private solve(inventory: Record<string, number>): Result {
    let bestTotal = 0;
    let bestCounts: Record<string, number> = {};
    let bestLeftoverScore = Number.MAX_SAFE_INTEGER;

    const maxFeedsPerRecipe = Math.max(...this.recipes.map((r) => r.feeds));

    this.branch(
      this.recipes,
      inventory,
      0,
      {},
      0,
      (counts, total) => {
        const leftovers = this.calculateLeftovers(inventory, counts);
        const leftoverScore = this.totalLeftovers(leftovers);

        if (total > bestTotal || (total === bestTotal && leftoverScore < bestLeftoverScore)) {
          bestTotal = total;
          bestCounts = { ...counts };
          bestLeftoverScore = leftoverScore;
        }
      },
      maxFeedsPerRecipe,
      () => bestTotal,
    );

    return this.buildResult(bestCounts, bestTotal, inventory);
  }

  private branch(
    recipes: Recipe[],
    remaining: Record<string, number>,
    index: number,
    counts: Record<string, number>,
    currentTotal: number,
    onBest: (counts: Record<string, number>, total: number) => void,
    maxFeedsPerRecipe: number,
    getBest: () => number,
  ): void {
    const remainingItems = Object.values(remaining).reduce((a, b) => a + b, 0);
    const optimistic = currentTotal + remainingItems * maxFeedsPerRecipe;

    if (optimistic <= getBest()) return;

    if (index === recipes.length) {
      onBest(counts, currentTotal);
      return;
    }

    const recipe = recipes[index];
    const max = this.maxCanMake(recipe, remaining);

    for (let k = max; k >= 0; k--) {
      const newRemaining = this.subtract(recipe, remaining, k);

      this.branch(
        recipes,
        newRemaining,
        index + 1,
        { ...counts, [recipe.name]: k },
        currentTotal + k * recipe.feeds,
        onBest,
        maxFeedsPerRecipe,
        getBest,
      );
    }
  }

  private maxCanMake(recipe: Recipe, remaining: Record<string, number>): number {
    let max = Number.MAX_SAFE_INTEGER;

    for (const [ing, qty] of Object.entries(recipe.req)) {
      const available = remaining[ing] ?? 0;
      max = Math.min(max, Math.floor(available / qty));
    }

    return max === Number.MAX_SAFE_INTEGER ? 0 : max;
  }

  private subtract(
    recipe: Recipe,
    remaining: Record<string, number>,
    count: number,
  ): Record<string, number> {
    const result = { ...remaining };

    for (const [ing, qty] of Object.entries(recipe.req)) {
      result[ing] = (result[ing] ?? 0) - qty * count;
    }

    return result;
  }

  private calculateLeftovers(
    inventory: Record<string, number>,
    counts: Record<string, number>,
  ): Record<string, number> {
    const leftovers = { ...inventory };

    for (const r of this.recipes) {
      const count = counts[r.name] ?? 0;

      for (const [ing, qty] of Object.entries(r.req)) {
        leftovers[ing] = (leftovers[ing] ?? 0) - qty * count;
      }
    }

    return leftovers;
  }

  private totalLeftovers(leftovers: Record<string, number>): number {
    return Object.values(leftovers).reduce((sum, v) => sum + v, 0);
  }

  private buildResult(
    counts: Record<string, number>,
    totalFed: number,
    inventory: Record<string, number>,
  ): Result {
    const plan: PlanEntry[] = this.recipes
      .filter((r) => (counts[r.name] ?? 0) > 0)
      .map((r) => ({
        name: r.name,
        qty: counts[r.name],
        feeds: counts[r.name] * r.feeds,
      }));

    const leftovers = this.calculateLeftovers(inventory, counts);

    return { plan, totalFed, leftovers };
  }
}
