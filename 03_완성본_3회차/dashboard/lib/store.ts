import { create } from "zustand";

// 여러 화면이 함께 보는 값: 지금 선택된 라인
type DashboardState = {
  selectedLineId: number | null;
  selectLine: (id: number | null) => void;
};

export const useDashboardStore = create<DashboardState>()((set) => ({
  selectedLineId: null,
  selectLine: (id) => set({ selectedLineId: id }),
}));
