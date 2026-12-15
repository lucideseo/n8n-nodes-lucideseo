import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IPollFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

/** LucideSEO's REST API. */
export const LUCIDESEO_API_URL = 'https://app.lucideseo.com/api/v1';

type Context = IExecuteFunctions | IPollFunctions | ILoadOptionsFunctions;

const HINTS: Record<string, { message: string; description: string }> = {
	'401': {
		message: 'LucideSEO did not accept the API key',
		description:
			'Create a new key in LucideSEO under Settings → API & MCP and update the credential.',
	},
	'403': {
		message: 'Your LucideSEO workspace is not set up yet',
		description: 'Finish setup in LucideSEO, then try again.',
	},
	'429': {
		message: 'LucideSEO is busy right now',
		description: 'Too many requests in a short time. Wait a minute and try again.',
	},
};

/** One request to LucideSEO's API. Errors carry LucideSEO's own message. */
export async function lucideSeoRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	options: { qs?: IDataObject; body?: IDataObject; itemIndex?: number } = {},
): Promise<IDataObject> {
	const request: IHttpRequestOptions = {
		method,
		url: `${LUCIDESEO_API_URL}${path}`,
		headers: { Accept: 'application/json' },
		qs: options.qs,
		body: options.body,
		json: true,
	};
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'lucideSeoApi',
			request,
		)) as IDataObject;
	} catch (error) {
		const status = String((error as { httpCode?: string }).httpCode ?? '');
		const hint = HINTS[status];
		const body = (error as { cause?: { response?: { data?: IDataObject } } }).cause?.response?.data;
		const message = typeof body?.message === 'string' ? body.message : undefined;
		throw new NodeApiError(this.getNode(), error as JsonObject, {
			message: hint?.message ?? message,
			description: hint ? (status === '403' && message ? message : hint.description) : undefined,
			itemIndex: options.itemIndex,
		});
	}
}

/** The list inside an answer (`items`, `pages`, …), as separate objects. */
export function listFrom(data: IDataObject, key: string): IDataObject[] {
	const value = data[key];
	return Array.isArray(value)
		? value.filter(
				(entry): entry is IDataObject =>
					typeof entry === 'object' && entry !== null && !Array.isArray(entry),
			)
		: [];
}
