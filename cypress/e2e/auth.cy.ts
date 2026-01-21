

function stubUsers(totalPages = 2) {
  cy.intercept('GET', 'https://reqres.in/api/users*', (req) => {
    const url = new URL(req.url);
    const page = Number(url.searchParams.get('page') ?? '1');

    const makeUser = (i: number) => ({
      id: i,
      email: `user${i}@example.com`,
      first_name: `User${i}`,
      last_name: `Test${i}`,
      avatar: `https://i.pravatar.cc/150?u=${i}`,
    });

    if (page === 1) {
      req.reply({
        statusCode: 200,
        body: {
          page: 1,
          per_page: 6,
          total: 12,
          total_pages: totalPages,
          data: Array.from({ length: 6 }, (_, idx) => makeUser(idx + 1)),
        },
      });
      return;
    }

    if (page === 2) {
      req.reply({
        statusCode: 200,
        body: {
          page: 2,
          per_page: 6,
          total: 12,
          total_pages: totalPages,
          data: Array.from({ length: 6 }, (_, idx) => makeUser(idx + 7)),
        },
      });
      return;
    }

    req.reply({ statusCode: 200, body: { page, per_page: 6, total: 12, total_pages: totalPages, data: [] } });
  }).as('getUsers');
}

describe('Auth flows', () => {
  it('redirects unauthenticated users from / to /register', () => {
    cy.visit('/');
    cy.url().should('include', '/register');
  });

  it('validates password confirmation on signup', () => {
    cy.visit('/register');

    cy.get('input[placeholder="eve.holt@reqres.in"]').type('eve.holt@reqres.in');
    cy.get('input[type="password"]').eq(0).type('pistol123');
    cy.get('input[type="password"]').eq(1).type('different');

    cy.contains('button', 'Sign Up').click();
    cy.contains("Passwords don't match").should('be.visible');
    cy.url().should('include', '/register');
  });

  it('signs up and lands on dashboard', () => {
    cy.intercept('POST', 'https://reqres.in/api/register', {
      statusCode: 200,
      body: { id: 4, token: 'test-token' },
    }).as('register');

    stubUsers();

    cy.visit('/register');
    cy.get('input[placeholder="eve.holt@reqres.in"]').type('eve.holt@reqres.in');
    cy.get('input[type="password"]').eq(0).type('pistol123');
    cy.get('input[type="password"]').eq(1).type('pistol123');
    cy.contains('button', 'Sign Up').click();

    cy.wait('@register');
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);
    cy.contains('User Management Dashboard').should('be.visible');
    cy.wait('@getUsers');
  });

  it('signs in and lands on dashboard', () => {
    cy.intercept('POST', 'https://reqres.in/api/login', {
      statusCode: 200,
      body: { token: 'test-token' },
    }).as('login');

    stubUsers();

    cy.visit('/login');
    cy.get('input[placeholder="eve.holt@reqres.in"]').type('eve.holt@reqres.in');
    cy.get('input[type="password"]').type('cityslicka');
    cy.contains('button', 'Sign In').click();

    cy.wait('@login');
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);
    cy.contains('User Management Dashboard').should('be.visible');
  });
});


