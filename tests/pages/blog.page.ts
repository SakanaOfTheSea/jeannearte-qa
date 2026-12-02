import type { Locator } from '@playwright/test';
import { SitePage } from './site.page';

export class BlogPage extends SitePage {
  override readonly path = '/blog';

  get articleLinks(): Locator {
    return this.page.locator('main a.blog-entry__link');
  }

  /** On an article: its title and the link back to the list. */
  get articleTitle(): Locator {
    return this.page.locator('#blog-post-title');
  }

  get backToList(): Locator {
    return this.page.locator('a.blog-post__back').first();
  }
}
