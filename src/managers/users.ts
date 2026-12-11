import type { APIUser } from "discord-api-types/v10";
import type { AppLike } from "../entities/base.js";
import { User } from "../entities/user.js";
import { BaseManager } from "./base.js";

/**
 * Manager for cached and fetched Discord {@link User} entities (`"users"` namespace).
 */
export class UsersManager extends BaseManager<APIUser, User> {
	/**
	 * Creates a new {@link UsersManager}.
	 *
	 * @param app - Application-like object exposing `rest` and `cache`.
	 */
	public constructor(app: AppLike) {
		super(app, "users");
	}

	/**
	 * Wraps a raw `APIUser` payload into a {@link User} instance.
	 *
	 * @param raw - Raw Discord user payload.
	 */
	public wrap(raw: APIUser): User {
		return new User(this.app, raw);
	}

	protected fetchRoute(id: string): string {
		return `/users/${id}`;
	}
}
