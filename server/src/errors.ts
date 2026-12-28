/** An error the person using the app can understand. Its message is sent to the browser. */
export class UserError extends Error {
  readonly statusCode: number

  constructor(statusCode: 400 | 404 | 409, message: string) {
    super(message)
    this.statusCode = statusCode
  }
}
