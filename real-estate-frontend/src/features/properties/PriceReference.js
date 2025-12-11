"use client";

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import locationService from "../../services/locationService";
import {
  FaChartLine,
  FaMapMarkerAlt,
  FaArrowUp,
  FaArrowDown,
  FaFilter,
  FaSpinner,
  FaCalculator,
  FaMapMarkedAlt,
  FaTrophy,
} from "react-icons/fa";
import { API_URL } from "../../services/api";

export default function PriceReference() {
  const navigate = useNavigate();
  const [purpose, setPurpose] = useState("sale"); // "sale" | "rent"
  const [searchParams, setSearchParams] = useState({
    propertyType: "",
    district: "",
  });

  const [propertyTypes, setPropertyTypes] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [selectedProvince, setSelectedProvince] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Quick Estimator state
  const [estimateArea, setEstimateArea] = useState("100");

  const [stats, setStats] = useState({
    unit: "triệu/m²",
    sampleCount: 0,
    avgPrice: 0,
    minPrice: 0,
    maxPrice: 0,
    lastMonthAvg: 0,
    lastYearAvg: 0,
    monthlySeries: [],
    regionalStats: [],
  });

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = "Tham khảo giá Bất động sản | Bất Động Sản 3MAN";
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement("meta");
      metaDesc.name = "description";
      document.head.appendChild(metaDesc);
    }
    metaDesc.content =
      "Tra cứu đơn giá bất động sản theo m2 (Mua bán), giá thuê theo tháng, biểu đồ xu hướng 12 tháng và công cụ ước tính giá nhà đất nhanh tại Việt Nam.";
  }, []);

  // Tải danh sách loại BĐS và Tỉnh/Thành phố
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [typesRes, provincesData] = await Promise.all([
          fetch(`${API_URL}/property-types`),
          locationService.getProvinces(),
        ]);
        const types = await typesRes.json();
        setPropertyTypes(Array.isArray(types) ? types : []);
        setProvinces(Array.isArray(provincesData) ? provincesData : []);
      } catch (err) {
        console.error("Error fetching initial data:", err);
      }
    };
    fetchInitialData();
  }, []);

  // Tải Quận/Huyện khi đổi Tỉnh/Thành
  useEffect(() => {
    const fetchDistricts = async () => {
      if (!selectedProvince) {
        setDistricts([]);
        setSearchParams((prev) => ({ ...prev, district: "" }));
        return;
      }
      try {
        const data = await locationService.getDistricts(selectedProvince);
        setDistricts(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Error fetching districts:", err);
        setDistricts([]);
      }
    };
    fetchDistricts();
  }, [selectedProvince]);

  // Gọi API thống kê SQL /api/properties/price-stats
  const fetchPriceStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ purpose });
      if (selectedProvince) params.append("province", selectedProvince);
      if (searchParams.district) params.append("district", searchParams.district);
      if (searchParams.propertyType) params.append("propertyType", searchParams.propertyType);

      const res = await fetch(`${API_URL}/properties/price-stats?${params.toString()}`);
      if (!res.ok) throw new Error("Không thể tải dữ liệu thống kê giá");
      const data = await res.json();

      setStats({
        unit: data.unit || (purpose === "rent" ? "triệu/tháng" : "triệu/m²"),
        sampleCount: data.sampleCount || 0,
        avgPrice: data.avgPrice || 0,
        minPrice: data.minPrice || 0,
        maxPrice: data.maxPrice || 0,
        lastMonthAvg: data.lastMonthAvg || 0,
        lastYearAvg: data.lastYearAvg || 0,
        monthlySeries: Array.isArray(data.monthlySeries) ? data.monthlySeries : [],
        regionalStats: Array.isArray(data.regionalStats) ? data.regionalStats : [],
      });
    } catch (err) {
      console.error("Error fetching price stats:", err);
      setError("Lỗi khi tải thống kê giá tham khảo");
    } finally {
      setLoading(false);
    }
  }, [purpose, selectedProvince, searchParams.district, searchParams.propertyType]);

  useEffect(() => {
    fetchPriceStats();
  }, [fetchPriceStats]);

  const monthDiff =
    stats.lastMonthAvg > 0 && stats.avgPrice > 0
      ? Math.round(((stats.avgPrice - stats.lastMonthAvg) / stats.lastMonthAvg) * 1000) / 10
      : 0;

  const yearDiff =
    stats.lastYearAvg > 0 && stats.avgPrice > 0
      ? Math.round(((stats.avgPrice - stats.lastYearAvg) / stats.lastYearAvg) * 1000) / 10
      : 0;

  const maxSeriesPrice = Math.max(
    ...stats.monthlySeries.map((m) => Number(m.avgPrice) || 0),
    1
  );
  const maxRegionalPrice = Math.max(
    ...stats.regionalStats.map((r) => Number(r.avgPrice) || 0),
    1
  );

  // Tính toán ước tính giá nhanh
  const parsedArea = Math.max(0, Number(estimateArea) || 0);
  const formatVndFromMillions = (millions) => {
    if (!millions || millions <= 0) return "0 triệu";
    if (millions >= 1000) {
      return `${(millions / 1000).toFixed(2)} tỷ`;
    }
    return `${Math.round(millions * 10) / 10} triệu`;
  };

  const estimatedAvg =
    purpose === "sale" ? parsedArea * stats.avgPrice : stats.avgPrice;
  const estimatedLow = estimatedAvg * 0.85;
  const estimatedHigh = estimatedAvg * 1.15;

  const handleOpenOnMap = (regionName = "") => {
    const query = new URLSearchParams();
    if (selectedProvince) query.set("province", selectedProvince);
    if (regionName || searchParams.district) {
      query.set("district", regionName || searchParams.district);
    }
    const qs = query.toString();
    navigate(qs ? `/ban-do?${qs}` : "/ban-do");
  };

  return (
    <main
      className="min-h-screen bg-slate-50 pt-24 pb-10 px-4 sm:px-6 lg:px-8"
      style={{ fontFamily: "'Roboto', Arial, sans-serif" }}
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="bg-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md border border-slate-800">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-3">
                <FaChartLine className="text-sky-300" aria-hidden="true" />
                <span>Tham khảo giá Bất động sản</span>
              </h1>
              <p className="text-sm text-blue-100 mt-1.5">
                Thống kê đơn giá trung bình theo m² (Mua bán) và giá thuê theo tháng từ dữ liệu thực tế
              </p>
            </div>

            {/* 2 Tabs: Giá Mua bán & Giá Cho thuê */}
            <div className="flex items-center gap-2 self-start">
              <div
                role="tablist"
                aria-label="Chọn loại giao dịch"
                className="inline-flex p-1 bg-white/15 backdrop-blur-sm rounded-xl border border-white/20"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={purpose === "sale"}
                  onClick={() => setPurpose("sale")}
                  className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                    purpose === "sale"
                      ? "bg-white text-blue-700 shadow-md"
                      : "text-white hover:bg-white/10"
                  }`}
                >
                  🏷️ Giá Mua bán (triệu/m²)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={purpose === "rent"}
                  onClick={() => setPurpose("rent")}
                  className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                    purpose === "rent"
                      ? "bg-white text-emerald-700 shadow-md"
                      : "text-white hover:bg-white/10"
                  }`}
                >
                  🔑 Giá Cho thuê (triệu/tháng)
                </button>
              </div>

              {/* Nút icon Xem trên bản đồ (không thêm text theo yêu cầu) */}
              <button
                type="button"
                onClick={() => handleOpenOnMap()}
                title="Xem trên bản đồ"
                aria-label="Xem trên bản đồ"
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/20 hover:bg-white text-white hover:text-blue-700 border border-white/30 shadow-md transition-all cursor-pointer"
              >
                <FaMapMarkedAlt className="text-lg" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {/* Bộ lọc */}
        <section
          aria-label="Bộ lọc khu vực và loại bất động sản"
          className="bg-white rounded-2xl p-5 shadow-md border border-slate-200/80"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
              <FaFilter className="text-blue-600" aria-hidden="true" />
              <span>Bộ lọc thống kê</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pr-province" className="block text-xs font-bold text-slate-600 mb-1">
                Tỉnh / Thành phố
              </label>
              <select
                id="pr-province"
                value={selectedProvince}
                onChange={(e) => setSelectedProvince(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-blue-500"
              >
                <option value="">Tất cả Tỉnh / Thành</option>
                {provinces.map((p) => (
                  <option key={p.MaTinh || p.id || p.code} value={p.MaTinh || p.id || p.name}>
                    {p.TenTinh || p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pr-district" className="block text-xs font-bold text-slate-600 mb-1">
                Quận / Huyện
              </label>
              <select
                id="pr-district"
                value={searchParams.district}
                onChange={(e) => setSearchParams((prev) => ({ ...prev, district: e.target.value }))}
                disabled={!selectedProvince}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-blue-500 disabled:opacity-50"
              >
                <option value="">Tất cả Quận / Huyện</option>
                {districts.map((d) => (
                  <option key={d.MaHuyen || d.id || d.code} value={d.MaHuyen || d.id || d.name}>
                    {d.TenHuyen || d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pr-type" className="block text-xs font-bold text-slate-600 mb-1">
                Loại bất động sản
              </label>
              <select
                id="pr-type"
                value={searchParams.propertyType}
                onChange={(e) =>
                  setSearchParams((prev) => ({ ...prev, propertyType: e.target.value }))
                }
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-blue-500"
              >
                <option value="">Tất cả loại BĐS</option>
                {propertyTypes.map((t) => (
                  <option key={t.MaLoaiNhaDat || t.id} value={t.MaLoaiNhaDat || t.id}>
                    {t.TenLoaiNhaDat || t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm font-bold">
            ⚠️ {error}
          </div>
        )}

        {/* Thẻ chỉ số tổng quan */}
        <section aria-label="Chỉ số giá tổng quan" aria-live="polite" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl shadow-md border border-slate-200/80">
            <div className="text-xs font-bold text-slate-500 uppercase">Giá trung bình</div>
            <div className="mt-2 text-2xl font-black text-blue-700">
              {loading ? <FaSpinner className="animate-spin" /> : `${stats.avgPrice} ${stats.unit}`}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Dựa trên <strong>{stats.sampleCount.toLocaleString("vi-VN")}</strong> tin mẫu hợp lệ
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-md border border-slate-200/80">
            <div className="text-xs font-bold text-slate-500 uppercase">Khoảng giá (Min - Max)</div>
            <div className="mt-2 text-lg font-black text-slate-800">
              {loading ? "..." : `${stats.minPrice} – ${stats.maxPrice}`}
            </div>
            <div className="mt-1 text-xs text-slate-500">{stats.unit}</div>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-md border border-slate-200/80">
            <div className="text-xs font-bold text-slate-500 uppercase">So với tháng trước</div>
            <div className="mt-2 flex items-center gap-2 text-xl font-black">
              {monthDiff >= 0 ? (
                <span className="text-emerald-600 flex items-center gap-1">
                  <FaArrowUp className="text-sm" /> +{monthDiff}%
                </span>
              ) : (
                <span className="text-rose-600 flex items-center gap-1">
                  <FaArrowDown className="text-sm" /> {monthDiff}%
                </span>
              )}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Tháng trước: {stats.lastMonthAvg} {stats.unit}
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-md border border-slate-200/80">
            <div className="text-xs font-bold text-slate-500 uppercase">So với năm trước</div>
            <div className="mt-2 flex items-center gap-2 text-xl font-black">
              {yearDiff >= 0 ? (
                <span className="text-emerald-600 flex items-center gap-1">
                  <FaArrowUp className="text-sm" /> +{yearDiff}%
                </span>
              ) : (
                <span className="text-rose-600 flex items-center gap-1">
                  <FaArrowDown className="text-sm" /> {yearDiff}%
                </span>
              )}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Năm trước: {stats.lastYearAvg} {stats.unit}
            </div>
          </div>
        </section>

        {/* Công cụ Ước tính giá BĐS nhanh (Quick Estimator) */}
        <section
          aria-label="Công cụ ước tính giá bất động sản nhanh"
          className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-black text-slate-800 flex items-center gap-2">
                <FaCalculator className="text-blue-600" aria-hidden="true" />
                <span>Ước tính giá BĐS nhanh</span>
              </h2>
              <p className="text-xs text-slate-600">
                Nhập diện tích (m²) để ước tính khoảng giá theo đơn giá trung bình khu vực đang chọn
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-blue-200 shadow-sm">
                <label htmlFor="quick-area" className="text-xs font-bold text-slate-600 whitespace-nowrap">
                  Diện tích (m²):
                </label>
                <input
                  id="quick-area"
                  type="number"
                  min="1"
                  max="100000"
                  value={estimateArea}
                  onChange={(e) => setEstimateArea(e.target.value)}
                  className="w-24 text-sm font-black text-blue-700 focus:outline-none text-right"
                />
              </div>

              <div className="bg-white px-4 py-2 rounded-xl border border-emerald-200 shadow-sm">
                <div className="text-[10px] font-bold text-slate-500 uppercase">
                  Khoảng giá ước tính ({purpose === "rent" ? "Thuê/tháng" : "Tổng giá bán"})
                </div>
                <div className="text-sm sm:text-base font-black text-emerald-700">
                  {stats.avgPrice > 0
                    ? `${formatVndFromMillions(estimatedLow)} – ${formatVndFromMillions(estimatedHigh)}`
                    : "Chưa đủ dữ liệu"}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Biểu đồ xu hướng giá 12 tháng & Bảng xếp hạng Quận/Huyện */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Biểu đồ cột xu hướng giá */}
          <section className="bg-white p-5 rounded-2xl shadow-md border border-slate-200/80">
            <h2 className="text-base font-black text-slate-800 mb-4 flex items-center gap-2">
              <FaChartLine className="text-indigo-600" aria-hidden="true" />
              <span>Biểu đồ xu hướng giá (6–12 tháng)</span>
            </h2>
            {stats.monthlySeries.length === 0 ? (
              <p className="text-sm text-slate-500 py-10 text-center">
                Chưa có dữ liệu biểu đồ trong 12 tháng gần nhất.
              </p>
            ) : (
              <div className="h-56 flex items-end gap-2 pt-6 pb-2 px-1 border-b border-slate-200">
                {stats.monthlySeries.map((m, idx) => {
                  const val = Number(m.avgPrice) || 0;
                  const heightPct = Math.max(8, Math.round((val / maxSeriesPrice) * 100));
                  return (
                    <div
                      key={idx}
                      className="flex-1 flex flex-col items-center justify-end h-full group relative"
                    >
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-7 bg-slate-900 text-white text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap pointer-events-none z-10">
                        {val} {stats.unit} ({m.count} tin)
                      </div>
                      <div
                        className="w-full max-w-[28px] rounded-t-md bg-blue-600 group-hover:bg-blue-700 transition-colors"
                        style={{ height: `${heightPct}%` }}
                      />
                      <span className="mt-1.5 text-[10px] font-bold text-slate-500 truncate max-w-full">
                        {m.month.slice(5)}/{m.month.slice(2, 4)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Bảng xếp hạng giá theo Quận/Huyện */}
          <section className="bg-white p-5 rounded-2xl shadow-md border border-slate-200/80">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-black text-slate-800 flex items-center gap-2">
                <FaTrophy className="text-amber-500" aria-hidden="true" />
                <span>Xếp hạng giá theo Quận / Huyện</span>
              </h2>
              <button
                type="button"
                onClick={() => handleOpenOnMap()}
                title="Xem trên bản đồ"
                aria-label="Xem trên bản đồ"
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white transition-all cursor-pointer"
              >
                <FaMapMarkedAlt className="text-sm" aria-hidden="true" />
              </button>
            </div>

            {stats.regionalStats.length === 0 ? (
              <p className="text-sm text-slate-500 py-10 text-center">
                Chưa có dữ liệu khu vực phù hợp.
              </p>
            ) : (
              <div className="space-y-3">
                {stats.regionalStats.map((row, idx) => {
                  const pct = Math.max(10, Math.round(((Number(row.avgPrice) || 0) / maxRegionalPrice) * 100));
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0 ${
                              idx === 0
                                ? "bg-amber-100 text-amber-700"
                                : idx === 1
                                ? "bg-slate-200 text-slate-700"
                                : idx === 2
                                ? "bg-orange-100 text-orange-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="font-bold text-slate-800 truncate">{row.region}</span>
                          <span className="text-[10px] text-slate-400">({row.count} tin)</span>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="font-black text-blue-700">
                            {row.avgPrice} {stats.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenOnMap(row.region)}
                            title="Xem trên bản đồ"
                            aria-label={`Xem ${row.region} trên bản đồ`}
                            className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-blue-600 text-slate-600 hover:text-white transition-colors cursor-pointer"
                          >
                            <FaMapMarkerAlt className="text-[10px]" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
