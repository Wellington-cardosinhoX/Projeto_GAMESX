import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../../app.routes';
import { HELP_TOPICS } from './help-topics';

describe('Help topic navigation', () => {
  beforeEach(async () => {
    const helpRoutes = routes.flatMap(route => route.children ?? [])
      .filter(route => route.path?.startsWith('ajuda'));
    await TestBed.configureTestingModule({ providers: [provideRouter(helpRoutes)] }).compileComponents();
  });

  it('connects every help card to a topic page', async () => {
    const harness = await RouterTestingHarness.create('/ajuda');
    const cards = harness.routeNativeElement!.querySelectorAll<HTMLAnchorElement>('.help-topic');
    expect(Array.from(cards, card => card.getAttribute('href'))).toEqual(
      HELP_TOPICS.map(topic => `/ajuda/${topic.slug}`),
    );
  });

  it('renders all four routes with their own content, action and current navigation item', async () => {
    const harness = await RouterTestingHarness.create();
    for (const topic of HELP_TOPICS) {
      await harness.navigateByUrl(`/ajuda/${topic.slug}`);
      const page = harness.routeNativeElement!;
      expect(page.querySelector('h1')?.textContent).toBe(topic.title);
      expect(page.querySelector('.topic-button')?.getAttribute('href')).toBe(topic.action.path);
      expect(page.querySelector('.topic-nav [aria-current="page"]')?.textContent).toContain(topic.title);
      expect(page.querySelectorAll('.topic-card').length).toBe(topic.sections.length);
      expect(page.querySelectorAll('details').length).toBe(topic.questions.length);
      expect(document.title).toBe(`${topic.title} | Ajuda GamesX`);
      expect(page.querySelector('.topic-back')?.getAttribute('href')).toBe('/ajuda');
    }
  });
});
