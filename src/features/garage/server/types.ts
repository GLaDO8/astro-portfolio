import type { GarageRequest, Product } from "../types";
export interface GarageEnv {
	readProducts: () => unknown;
	editor?: {
		writeProducts(products: Product[]): void;
		putPhoto(key: string, bytes: Uint8Array): Promise<void>;
		hasPhoto(key: string): boolean;
		getPhoto(key: string): Promise<Response | null>;
	};
	notifyRequest?: (request: GarageRequest) => Promise<void>;
	passwordHash?: string;
	demo?: boolean;
	clientIp: (request: Request) => string;
}
