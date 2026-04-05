import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { KeyValuePipe } from '@angular/common';
import { FoodService } from './services/food.service';
@Component({
  selector: 'app-root',
  imports: [KeyValuePipe],
  templateUrl: './app.html',
  styleUrl: './app.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly title = signal('recipes');
  foodService = inject(FoodService);
  readonly data = this.foodService.calculation;

  readonly efficiency = computed(() => {
    const data = this.data();

    const totalInitial = Object.values(this.foodService.inventory()).reduce((a, b) => a + b, 0);
    const totalLeft = Object.values(data.leftovers).reduce((a, b) => a + b, 0);

    const used = totalInitial - totalLeft;

    return totalInitial === 0 ? 0 : Math.round((used / totalInitial) * 100);
  });
  readonly totalLeftovers = computed(() => {
    return Object.values(this.data().leftovers).reduce((a, b) => a + b, 0);
  });
}
