import { definePluginEntry } from 'openclaw/plugin-sdk/plugin-entry';
import { invoke, profiles, statuses } from './client.js';

export default definePluginEntry({
  id: 'login-bridge',
  name: 'Login Bridge (Beta)',
  description: 'Simulated login requests over a local Unix socket. Beta, no warranty.',
  register(api) {
    api.registerTool({
      name: 'login_bridge_request',
      description: 'BETA DEMO: Request a simulated login. Never authenticates to a real service.',
      parameters: {
        type: 'object', additionalProperties: false, required: ['profile'],
        properties: { profile: { type: 'string', enum: [...profiles] } },
      },
      outputSchema: {
        type: 'object', additionalProperties: false, required: ['status'],
        properties: { status: { type: 'string', enum: [...statuses] } },
      },
      async execute(_id, args) {
        const valid = args && Object.keys(args).length === 1 && Object.hasOwn(args, 'profile');
        const status = valid ? await invoke(args.profile) : 'invalid_profile';
        return { content: [{ type: 'text', text: status }], details: { status } };
      },
    }, { optional: true });
  },
});
