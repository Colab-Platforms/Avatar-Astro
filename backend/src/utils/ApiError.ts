export class ApiError extends Error {
    statusCode: number;
    /** Optional typed details for the client, e.g. { code: "STALE_REVISION" }. Sent to the browser as is: never put secrets here. */
    data?: Record<string, unknown>;

    constructor(message: string, statusCode: number, data?: Record<string, unknown>) {
        super(message);
        this.statusCode = statusCode;
        if (data) this.data = data;
        Object.setPrototypeOf(this, ApiError.prototype);
    }
}
