export type ProductStatus = "available" | "unavailable";
export interface Product {
	id: string;
	title: string;
	description: string;
	brand: string;
	originalUrl: string;
	pricePaise: number;
	imageKey: string | null;
	status: ProductStatus;
}
export interface BoxItem {
	id: string;
	title: string;
}
export interface GarageRequest {
	id: string;
	name: string;
	email: string;
	whatsapp: string;
	city: string;
	notes: string;
	items: { id: string; title: string; pricePaise: number }[];
}
