function stubUsersOnce() {
  cy.intercept('GET', 'https://reqres.in/api/users*', {
    statusCode: 200,
    body: {
      page: 1,
      per_page: 6,
      total: 6,
      total_pages: 1,
      data: [
        {
          id: 1,
          email: 'user1@example.com',
          first_name: 'User1',
          last_name: 'Test1',
          avatar: 'https://i.pravatar.cc/150?u=1',
        },
      ],
    },
  }).as('getUsers');
}

describe('Theme persistence', () => {
  it('persists selected theme across reloads', () => {
    cy.intercept('POST', 'https://reqres.in/api/login', {
      statusCode: 200,
      body: { token: 'test-token' },
    }).as('login');

    stubUsersOnce();

    cy.visit('/login');
    cy.get('input[placeholder="eve.holt@reqres.in"]').type('eve.holt@reqres.in');
    cy.get('input[type="password"]').type('cityslicka');
    cy.contains('button', 'Sign In').click();
    cy.wait('@login');
    cy.wait('@getUsers');

    // Set theme to dark via UI.
    cy.contains('button', 'Theme').click();
    cy.contains('[role="menuitem"]', 'Dark').click();

    cy.window().then((win) => {
      expect(win.localStorage.getItem('femi-tech-theme')).to.eq('dark');
    });

    cy.get('html').should('have.class', 'dark');

    // Reload should preserve dark mode.
    cy.reload();
    cy.get('html').should('have.class', 'dark');
  });
});


