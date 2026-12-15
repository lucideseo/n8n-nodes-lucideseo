import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class LucideSeoApi implements ICredentialType {
	name = 'lucideSeoApi';

	displayName = 'LucideSEO API';

	icon: Icon = { light: 'file:../icons/lucideseo.svg', dark: 'file:../icons/lucideseo.dark.svg' };

	documentationUrl = 'https://github.com/lucideseo/n8n-nodes-lucideseo#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Create a key in LucideSEO under Settings → API & MCP. It starts with lseo_.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://app.lucideseo.com/api/v1',
			url: '/workspace',
			method: 'GET',
		},
	};
}
