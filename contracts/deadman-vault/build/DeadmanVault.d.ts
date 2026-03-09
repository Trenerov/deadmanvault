declare namespace __AdaptedExports {
  /** Exported memory */
  export const memory: WebAssembly.Memory;
  /**
   * contracts/deadman-vault/src/index/abort
   * @param message `~lib/string/String`
   * @param fileName `~lib/string/String`
   * @param line `u32`
   * @param column `u32`
   */
  export function abort(message: string, fileName: string, line: number, column: number): void;
  /**
   * ~lib/@btc-vision/btc-runtime/runtime/exports/index/execute
   * @param calldataLength `u32`
   * @returns `u32`
   */
  export function execute(calldataLength: number): number;
  /**
   * ~lib/@btc-vision/btc-runtime/runtime/exports/index/onDeploy
   * @param calldataLength `u32`
   * @returns `u32`
   */
  export function onDeploy(calldataLength: number): number;
}
/** Instantiates the compiled WebAssembly module with the given imports. */
export declare function instantiate(module: WebAssembly.Module, imports: {
  env: unknown,
}): Promise<typeof __AdaptedExports>;
