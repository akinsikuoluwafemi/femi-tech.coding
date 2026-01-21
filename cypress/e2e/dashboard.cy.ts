function stubUsers() {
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

    const total_pages = 2;

    if (page === 1) {
      req.reply({
        statusCode: 200,
        body: {
          page: 1,
          per_page: 6,
          total: 12,
          total_pages,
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
          total_pages,
          data: Array.from({ length: 6 }, (_, idx) => makeUser(idx + 7)),
        },
      });
      return;
    }

    req.reply({ statusCode: 200, body: { page, per_page: 6, total: 12, total_pages, data: [] } });
  }).as('getUsers');
}

function loginViaUI() {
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
  cy.wait('@getUsers');
}

describe('Dashboard CRUD + pagination', () => {
  it('paginates 6 users per page', () => {
    loginViaUI();

    cy.contains('Page').should('contain.text', 'Page 1 of 2');
    cy.contains('User1 Test1').should('be.visible');
    cy.contains('User6 Test6').should('be.visible');
    cy.contains('User7 Test7').should('not.exist');

    cy.contains('button', 'Next').click();
    cy.contains('Page').should('contain.text', 'Page 2 of 2');
    cy.contains('User7 Test7').should('be.visible');
    cy.contains('User12 Test12').should('be.visible');
  });

  it('creates a user in local state and disappears on reload', () => {
    loginViaUI();

    cy.intercept('POST', 'https://reqres.in/api/users', {
      statusCode: 201,
      body: { id: 99, createdAt: new Date().toISOString() },
    }).as('createUser');

    // Radix Dialog sets pointer-events on <body> during open/close; force click avoids flake.
    cy.contains('button', 'Create user').click({ force: true });
    cy.get('input#create-first').type('Ada');
    cy.get('input#create-last').type('Lovelace');
    cy.get('input#create-email').type('ada@example.com');
    cy.get('input#create-job').type('engineer');
    // Avoid matching the "Create user" trigger behind the dialog.
    cy.get('[role="dialog"]').contains('button', /^Create$/).click();

    cy.wait('@createUser');
    cy.contains('Ada Lovelace').should('be.visible');

    // Refresh should discard local changes (re-fetch stubbed list).
    cy.reload();
    cy.wait('@getUsers');
    cy.contains('Ada Lovelace').should('not.exist');
  });

  it('updates a user in local state', () => {
    loginViaUI();

    cy.intercept('PUT', /https:\/\/reqres\.in\/api\/users\/\d+/, {
      statusCode: 200,
      body: { updatedAt: new Date().toISOString() },
    }).as('updateUser');

    cy.contains('User1 Test1').parents('tr').within(() => {
      cy.contains('button', 'Edit').click();
    });

    cy.get('input#edit-first').clear().type('Updated');
    cy.contains('button', 'Save').click();
    cy.wait('@updateUser');

    cy.contains('Updated Test1').should('be.visible');
  });

  it('optimistically deletes a user and it comes back on reload', () => {
    loginViaUI();

    cy.on('window:confirm', () => true);

    // Reqres often returns 204 with empty body.
    cy.intercept('DELETE', /https:\/\/reqres\.in\/api\/users\/\d+/, {
      statusCode: 204,
      body: '',
    }).as('deleteUser');

    cy.contains('User1 Test1').should('be.visible');
    cy.contains('User1 Test1').parents('tr').within(() => {
      cy.contains('button', 'Delete').click();
    });

    // Optimistic removal: should disappear immediately.
    cy.contains('User1 Test1').should('not.exist');
    cy.wait('@deleteUser');

    // Refresh should restore original list.
    cy.reload();
    cy.wait('@getUsers');
    cy.contains('User1 Test1').should('be.visible');
  });
});


