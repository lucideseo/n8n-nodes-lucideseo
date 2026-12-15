import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeProperties,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { listFrom, lucideSeoRequest } from './shared/transport';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Action = {
	method: 'GET' | 'POST';
	/** Path after /api/v1; `{id}` is the page or opportunity ID. */
	path: string;
	/** The list in the answer to split into separate items, if any. */
	list?: string;
};

/** The LucideSEO API endpoint behind each action. */
const ACTIONS: Record<string, Action> = {
	'workspace:get': { method: 'GET', path: '/workspace' },
	'workspace:getWeeklySummary': { method: 'GET', path: '/weekly-summary' },
	'opportunity:getMany': { method: 'GET', path: '/opportunities', list: 'items' },
	'opportunity:setStatus': { method: 'POST', path: '/opportunities/{id}/status' },
	'opportunity:requestPage': { method: 'POST', path: '/opportunities/{id}/request-page' },
	'page:getMany': { method: 'GET', path: '/pages', list: 'items' },
	'page:get': { method: 'GET', path: '/pages/{id}' },
	'page:export': { method: 'GET', path: '/pages/{id}/export' },
	'page:approve': { method: 'POST', path: '/pages/{id}/approve' },
	'page:markPublished': { method: 'POST', path: '/pages/{id}/published' },
	'publishedPage:getMany': { method: 'GET', path: '/published-pages', list: 'pages' },
	'insight:getSiteIssues': { method: 'GET', path: '/site-issues', list: 'issues' },
	'insight:getSearchPerformance': { method: 'GET', path: '/search-performance' },
	'insight:getAiVisibility': { method: 'GET', path: '/ai-visibility' },
	'insight:getFreeToolIdeas': { method: 'GET', path: '/free-tool-ideas', list: 'ideas' },
};

const show = (resource: string, operation: string[]) => ({
	displayOptions: { show: { resource: [resource], operation } },
});

const contentItemId = (operations: string[]): INodeProperties => ({
	displayName: 'Page ID',
	name: 'contentItemId',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'e.g. 3f0c1a52-…',
	description: 'The page’s contentItemId, from Get Many Pages or the LucideSEO Trigger',
	...show('page', operations),
});

const opportunityId = (operations: string[]): INodeProperties => ({
	displayName: 'Opportunity ID',
	name: 'opportunityId',
	type: 'string',
	required: true,
	default: '',
	description: 'The opportunityId, from Get Many Opportunities',
	...show('opportunity', operations),
});

export class LucideSeo implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'LucideSEO',
		name: 'lucideSeo',
		icon: { light: 'file:../../icons/lucideseo.svg', dark: 'file:../../icons/lucideseo.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Get new pages, approve them, publish them anywhere and track Google and AI answers',
		defaults: { name: 'LucideSEO' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'lucideSeoApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Insight', value: 'insight' },
					{ name: 'Opportunity', value: 'opportunity' },
					{ name: 'Page', value: 'page' },
					{ name: 'Published Page', value: 'publishedPage' },
					{ name: 'Workspace', value: 'workspace' },
				],
				default: 'page',
			},

			// Workspace
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['workspace'] } },
				options: [
					{
						name: 'Get',
						value: 'get',
						action: 'Get the workspace overview',
						description: 'Workspace name, setup status and publishing destinations',
					},
					{
						name: 'Get Weekly Summary',
						value: 'getWeeklySummary',
						action: 'Get the weekly SEO summary',
						description:
							'Pages published this week, AI mentions, visitors from AI and the top things to do next',
					},
				],
				default: 'getWeeklySummary',
			},

			// Opportunity
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['opportunity'] } },
				options: [
					{
						name: 'Get Many',
						value: 'getMany',
						action: 'Get many opportunities',
						description: 'The ranked to-do list: pages to write, improve or fix',
					},
					{
						name: 'Request Page',
						value: 'requestPage',
						action: 'Request a new page',
						description:
							'LucideSEO plans and writes the page for a new-page opportunity (counts toward your plan)',
					},
					{
						name: 'Set Status',
						value: 'setStatus',
						action: 'Shortlist or dismiss an opportunity',
					},
				],
				default: 'getMany',
			},
			{
				displayName: 'Kind',
				name: 'kind',
				required: true,
				type: 'options',
				options: [
					{ name: 'All', value: '' },
					{ name: 'Fix a Page', value: 'fix_page' },
					{ name: 'Improve a Page', value: 'improve_page' },
					{ name: 'New Page', value: 'new_page' },
				],
				default: '',
				...show('opportunity', ['getMany']),
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 50 },
				default: 50,
				description: 'Max number of results to return',
				...show('opportunity', ['getMany']),
			},
			opportunityId(['setStatus', 'requestPage']),
			{
				displayName: 'Status',
				name: 'status',
				required: true,
				type: 'options',
				options: [
					{ name: 'Dismissed', value: 'dismissed' },
					{ name: 'New', value: 'discovered' },
					{ name: 'Shortlisted', value: 'shortlisted' },
				],
				default: 'shortlisted',
				...show('opportunity', ['setStatus']),
			},

			// Page
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['page'] } },
				options: [
					{
						name: 'Approve',
						value: 'approve',
						action: 'Approve a page',
						description: 'Approve a page waiting for review. Approving does not publish it.',
					},
					{
						name: 'Export',
						value: 'export',
						action: 'Export an approved page',
						description:
							'The approved page as Markdown or HTML, with its slug, meta title and meta description',
					},
					{
						name: 'Get',
						value: 'get',
						action: 'Get a page',
						description: 'A page with its sections, checks and version ID',
					},
					{
						name: 'Get Many',
						value: 'getMany',
						action: 'Get many pages',
						description: 'Every page in progress, with its status',
					},
					{
						name: 'Mark Published',
						value: 'markPublished',
						action: 'Record where a page went live',
						description:
							'Tell LucideSEO the address of a page you published yourself, so it can track it',
					},
				],
				default: 'getMany',
			},
			{
				displayName: 'Only Ready to Publish',
				name: 'onlyExportable',
				required: true,
				type: 'boolean',
				default: false,
				description: 'Whether to return only approved pages that can be exported and published',
				...show('page', ['getMany']),
			},
			contentItemId(['get', 'export', 'approve', 'markPublished']),
			{
				displayName: 'Version ID',
				name: 'versionId',
				type: 'string',
				required: true,
				default: '',
				description:
					'The versionId from Get Page. If the page changed since, nothing is approved, so you never approve a version you did not read.',
				...show('page', ['approve']),
			},
			{
				displayName: 'Format',
				name: 'format',
				required: true,
				type: 'options',
				options: [
					{
						name: 'Markdown',
						value: 'markdown',
						description: 'The body only, to put in your site’s template',
					},
					{ name: 'HTML', value: 'html', description: 'A complete standalone page' },
				],
				default: 'markdown',
				...show('page', ['export']),
			},
			{
				displayName: 'Live URL',
				name: 'url',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'https://example.com/blog/page',
				...show('page', ['markPublished']),
			},

			// Published page
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['publishedPage'] } },
				options: [
					{
						name: 'Get Many',
						value: 'getMany',
						action: 'Get many published pages',
						description: 'Live pages and how they are doing',
					},
				],
				default: 'getMany',
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				...show('publishedPage', ['getMany']),
				options: [
					{
						displayName: 'Search',
						name: 'q',
						type: 'string',
						default: '',
						description: 'Find pages by title or keyword',
					},
					{
						displayName: 'Status',
						name: 'status',
						type: 'options',
						options: [
							{ name: 'Doing Well', value: 'active' },
							{ name: 'Missing', value: 'missing' },
							{ name: 'Needs Attention', value: 'needs_attention' },
						],
						default: 'needs_attention',
					},
					{
						displayName: 'Page Number',
						name: 'page',
						type: 'number',
						typeOptions: { minValue: 1 },
						default: 1,
					},
				],
			},

			// Insight
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['insight'] } },
				options: [
					{
						name: 'Get AI Visibility',
						value: 'getAiVisibility',
						action: 'Get how AI assistants talk about you',
						description:
							'How often ChatGPT, Claude, Gemini and others mention you and your competitors',
					},
					{
						name: 'Get Free Tool Ideas',
						value: 'getFreeToolIdeas',
						action: 'Get free tool ideas',
					},
					{
						name: 'Get Search Performance',
						value: 'getSearchPerformance',
						action: 'Get search rankings and quick wins',
					},
					{
						name: 'Get Site Issues',
						value: 'getSiteIssues',
						action: 'Get site health issues',
						description: 'Problems from the latest site check, with how to fix each one',
					},
				],
				default: 'getAiVisibility',
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 100 },
				default: 50,
				description: 'Max number of results to return',
				...show('insight', ['getSiteIssues']),
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				const action = ACTIONS[`${resource}:${operation}`];
				if (!action) {
					throw new NodeOperationError(
						this.getNode(),
						`The operation "${operation}" is not supported`,
						{
							itemIndex: i,
						},
					);
				}

				const qs: IDataObject = {};
				const body: IDataObject = {};
				const id = (name: string) => {
					const value = (this.getNodeParameter(name, i) as string).trim();
					if (!UUID.test(value)) {
						throw new NodeOperationError(this.getNode(), `That ${name} doesn't look right`, {
							itemIndex: i,
							description: 'Use the ID exactly as LucideSEO returned it.',
						});
					}
					return value;
				};

				let path = action.path;
				if (resource === 'opportunity' && operation !== 'getMany') {
					path = path.replace('{id}', id('opportunityId'));
				}
				if (resource === 'page' && operation !== 'getMany') {
					path = path.replace('{id}', id('contentItemId'));
				}

				if (resource === 'opportunity' && operation === 'getMany') {
					const kind = this.getNodeParameter('kind', i) as string;
					if (kind) qs.kind = kind;
					qs.limit = this.getNodeParameter('limit', i) as number;
				}
				if (resource === 'opportunity' && operation === 'setStatus') {
					body.status = this.getNodeParameter('status', i) as string;
				}
				if (resource === 'page' && operation === 'approve') body.versionId = id('versionId');
				if (resource === 'page' && operation === 'export') {
					qs.format = this.getNodeParameter('format', i) as string;
				}
				if (resource === 'page' && operation === 'markPublished') {
					body.url = (this.getNodeParameter('url', i) as string).trim();
				}
				if (resource === 'publishedPage') {
					const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
					for (const key of ['q', 'status', 'page']) {
						if (filters[key] !== undefined && filters[key] !== '') qs[key] = filters[key];
					}
				}
				if (resource === 'insight' && operation === 'getSiteIssues') {
					qs.limit = this.getNodeParameter('limit', i) as number;
				}

				const data = await lucideSeoRequest.call(this, action.method, path, {
					qs,
					body: action.method === 'POST' ? body : undefined,
					itemIndex: i,
				});

				if (action.list) {
					let list = listFrom(data, action.list);
					if (
						resource === 'page' &&
						operation === 'getMany' &&
						this.getNodeParameter('onlyExportable', i)
					) {
						list = list.filter((entry) => entry.exportable === true);
					}
					for (const entry of list) returnData.push({ json: entry, pairedItem: { item: i } });
				} else {
					returnData.push({ json: data, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				// Both error types hand back the original when it is already one of theirs.
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject, { itemIndex: i });
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
