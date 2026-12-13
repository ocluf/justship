import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { sendViaSequenzy } from './sequenzy';

describe('sendViaSequenzy', () => {
	const originalFetch = globalThis.fetch;

	afterEach(() => {
		globalThis.fetch = originalFetch;
	});

	it('posts transactional HTML payload to Sequenzy API', async () => {
		let url = '';
		let init: RequestInit | undefined;
		globalThis.fetch = (async (input: string | URL | Request, opts?: RequestInit) => {
			url = String(input);
			init = opts;
			return new Response(JSON.stringify({ success: true, emailSendId: 'send_3' }), {
				status: 200,
				headers: { 'Content-Type': 'application/json' }
			});
		}) as typeof fetch;

		const data = await sendViaSequenzy({
			apiKey: 'seq_live_test',
			from: 'noreply@example.com',
			to: 'user@example.com',
			subject: 'Login',
			htmlBody: '<p>Magic link</p>'
		});

		assert.equal(url, 'https://api.sequenzy.com/api/v1/transactional/send');
		assert.equal(data?.emailSendId, 'send_3');
		assert.equal(
			(init?.headers as Record<string, string> | undefined)?.Authorization,
			'Bearer seq_live_test'
		);
	});

	it('throws on API error without leaking key', async () => {
		globalThis.fetch = (async () =>
			new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), {
				status: 401,
				headers: { 'Content-Type': 'application/json' }
			})) as typeof fetch;

		await assert.rejects(
			() =>
				sendViaSequenzy({
					apiKey: 'seq_live_secret_value',
					from: 'noreply@example.com',
					to: 'user@example.com',
					subject: 'Login',
					htmlBody: '<p>Magic link</p>'
				}),
			(err: Error) => {
				assert.match(err.message, /401/);
				assert.ok(!err.message.includes('seq_live_secret_value'));
				return true;
			}
		);
	});
});
