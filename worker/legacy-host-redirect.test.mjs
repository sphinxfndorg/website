import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './main.js';

test('legacy SPX and admin hosts redirect to the new hosts while preserving path and query', async () => {
  const cases = [
    ['spx.sphinxfnd.org', 'investor.sphinxfnd.org'],
    ['adm.sphinxfnd.org', 'treasury.sphinxfnd.org'],
    ['spx-staging.sphinxfnd.org', 'investor-staging.sphinxfnd.org'],
    ['adm-staging.sphinxfnd.org', 'treasury-staging.sphinxfnd.org'],
  ];

  for (const [legacyHost, newHost] of cases) {
    const response = await worker.fetch(new Request(
      `http://${legacyHost}/account/orders/42?tab=history&next=%2Fsettings`,
    ), {}, {});

    assert.equal(response.status, 308);
    assert.equal(
      response.headers.get('location'),
      `https://${newHost}/account/orders/42?tab=history&next=%2Fsettings`,
    );
  }
});
