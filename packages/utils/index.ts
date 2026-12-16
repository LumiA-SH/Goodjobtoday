export function message(error: unknown) {
  return error instanceof Error ? error.message : "처리에 실패했습니다.";
}
