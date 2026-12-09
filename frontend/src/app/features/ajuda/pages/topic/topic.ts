import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { HELP_TOPICS, HelpTopic } from './help-topics';

@Component({
  selector: 'app-help-topic',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './topic.html',
  styleUrl: './topic.css',
})
export class HelpTopicPage {
  private route = inject(ActivatedRoute);
  private data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  readonly topic = computed(() => this.data()['topic'] as HelpTopic);
  readonly topics = HELP_TOPICS;
}
