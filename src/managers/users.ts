import type { APIUser } from "discord-api-types/v10";
import type { AppLike } from "../entities/base.js";
import { User } from "../entities/user.js";
import { BaseManager } from "./base.js";

export class UsersManager extends BaseManager<APIUser, User> {
	public constructor(app: AppLike) {
		super(app, "users");
	}

	public wrap(raw: APIUser): User {
		return new User(this.app, raw);
	}

	protected fetchRoute(id: string): string {
		return `/users/${id}`;
	}
}
