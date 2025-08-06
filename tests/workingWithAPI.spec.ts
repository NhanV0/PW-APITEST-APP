import { test, expect } from '@playwright/test';
import tags from '../test-data/tags.json';
import { get } from 'http';

test.beforeEach(async ({ page }) => {
  // Navigate to the page before each test
  await page.route('*/**/api/tags', async route => {
    // Mock the API response
    await route.fulfill({
      body: JSON.stringify(tags)
    })
  })

  // Open the page
  await page.context().clearCookies();
  await page.goto('https://conduit.bondaracademy.com/', { waitUntil: 'networkidle' });
})

test('has title', async ({ page }) => {
  await page.route('*/**/api/articles?limit=10&offset=0', async route => {
    const response = await route.fetch()
    const responseBody = await response.json()
    responseBody.articles[0].title = 'This is a MOCK test title'
    responseBody.articles[0].description = 'This is a MOCK test description'

    await route.fulfill({
      response: response,
      body: JSON.stringify(responseBody)
    })
  })

  await page.getByText('Global Feed').click()
  await expect(page.locator('.navbar-brand')).toHaveText('conduit');
  await expect(page.locator('app-article-preview h1').first()).toContainText('This is a MOCK test title')
  await expect(page.locator('app-article-preview p').first()).toContainText('This is a MOCK test description')
});

test('delete article', async ({ page, request }) => {
  // Create an article
  const articleResponse = await request.post('https://conduit-api.bondaracademy.com/api/articles/', {
    data: {
      "article": { "title": "This is a test article", "description": "This is a test description", "body": "This is a test body", "tagList": [] }
    },
  })
  expect(articleResponse.status()).toBe(201)

  await page.getByText('Global Feed').click()
  await page.getByText('This is a test article').click()
  await page.getByRole('button', { name: 'Delete Article' }).first().click()
  await page.getByText('Global Feed').click()

  await expect(page.locator('app-article-preview h1').first()).not.toContainText('This is a test title')

})

test('create article', async ({ page, request }) => {
  await page.getByText('New Article').click()
  await page.getByRole('textbox', { name: 'Article Title' }).fill('This is a test article')
  await page.getByRole('textbox', { name: 'What\'s this article about?' }).fill('This is a test description')
  await page.getByRole('textbox', { name: 'Write your article (in markdown)' }).fill('This is a test body')
  await page.getByRole('button', { name: 'Publish Article' }).click()
  const articleResponse = await page.waitForResponse('https://conduit-api.bondaracademy.com/api/articles/')
  const articleResponseBody = await articleResponse.json()
  const slugId = articleResponseBody.article.slug

  await expect(page.locator('.article-page h1')).toContainText('This is a test article')
  await page.getByText('Home').click()
  await page.getByText('Global Feed').click()
  await expect(page.locator('app-article-list').first()).toContainText('This is a test article')

  // Clean up by deleting the article
  const deleteArticleRequest = await request.delete(`https://conduit-api.bondaracademy.com/api/articles/${slugId}`)
  expect(deleteArticleRequest.status()).toBe(204)
})
