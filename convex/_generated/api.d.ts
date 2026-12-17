/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as authTest from "../authTest.js";
import type * as dashboard from "../dashboard.js";
import type * as donations from "../donations.js";
import type * as emailTemplates from "../emailTemplates.js";
import type * as gallery from "../gallery.js";
import type * as http from "../http.js";
import type * as lib_adminAuth from "../lib/adminAuth.js";
import type * as lib_galleryValidation from "../lib/galleryValidation.js";
import type * as lib_helpers from "../lib/helpers.js";
import type * as pdfReceipt from "../pdfReceipt.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  authTest: typeof authTest;
  dashboard: typeof dashboard;
  donations: typeof donations;
  emailTemplates: typeof emailTemplates;
  gallery: typeof gallery;
  http: typeof http;
  "lib/adminAuth": typeof lib_adminAuth;
  "lib/galleryValidation": typeof lib_galleryValidation;
  "lib/helpers": typeof lib_helpers;
  pdfReceipt: typeof pdfReceipt;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
