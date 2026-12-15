import type {
	IDataObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { listFrom, lucideSeoRequest } from '../LucideSeo/shared/transport';

/** Page Approved: any page that passed review (exportable), even one that went live between checks. */
const matches = (event: string, page: IDataObject) =>
	event === 'pageApproved' ? page.exportable === true : page.status === 'published';

export class LucideSeoTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'LucideSEO Trigger',
		name: 'lucideSeoTrigger',
		icon: { light: 'file:../../icons/lucideseo.svg', dark: 'file:../../icons/lucideseo.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when a page is approved or goes live in LucideSEO',
		defaults: { name: 'LucideSEO Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'lucideSeoApi', required: true }],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				options: [
					{
						name: 'Page Approved',
						value: 'pageApproved',
						description:
							'A page passed review and is ready to publish. Use it to publish the page anywhere.',
					},
					{
						name: 'Page Published',
						value: 'pagePublished',
						description: 'A page went live',
					},
				],
				default: 'pageApproved',
			},
		],
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const event = this.getNodeParameter('event') as string;
		const state = this.getWorkflowStaticData('node') as { seen?: string[] };
		const data = await lucideSeoRequest.call(this, 'GET', '/pages');
		const pages = listFrom(data, 'items').filter((page) => matches(event, page));

		if (this.getMode() === 'manual') {
			// A test run shows the newest matching page, so the next node can be set up with real fields.
			const [newest] = [...pages].sort((a, b) =>
				String(b.updatedAt).localeCompare(String(a.updatedAt)),
			);
			return newest ? [this.helpers.returnJsonArray([newest])] : null;
		}

		const firstRun = state.seen === undefined;
		const seen = new Set(state.seen ?? []);
		const fresh = pages.filter((page) => !seen.has(String(page.contentItemId)));
		// Remember every page that matches now; a page that stops matching can fire again later.
		state.seen = pages.map((page) => String(page.contentItemId));

		// The first run only takes note of what's already there, so turning the workflow on doesn't fire for old pages.
		if (firstRun || fresh.length === 0) return null;
		return [this.helpers.returnJsonArray(fresh)];
	}
}
