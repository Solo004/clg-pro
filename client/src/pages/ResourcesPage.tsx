import React from 'react';
import { Building2, Users } from 'lucide-react';
import { formatSlot } from '../services/api';
import type { ResourcesData } from '../types';
import { SectionCard } from '../components/common/SectionCard';
import { StatusBadge } from '../components/common/StatusBadge';

interface ResourcesPageProps {
  data: ResourcesData | null;
  loading: boolean;
}

export const ResourcesPage: React.FC<ResourcesPageProps> = ({ data, loading }) => {
  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-gray-500">Loading faculty &amp; room availability...</div>;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-brand-maroon">
          Faculty, Rooms &amp; Free-Period Matrix
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Exact declared availability windows for <span className="font-semibold text-gray-800">{data.date}</span>. ClassRescue never invents or assumes availability outside these declared periods.
        </p>
      </div>

      {/* Faculty Availability Table */}
      <SectionCard
        title="Faculty Directory & Declared Free Periods"
        badge={`${data.faculty.length} FACULTY`}
        bodyClassName="p-0"
        rightSlot={<Users className="w-4 h-4 text-white/80" />}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                <th className="py-2.5 px-4">Faculty</th>
                <th className="py-2.5 px-4">Qualified Subjects</th>
                <th className="py-2.5 px-4">Declared Free Period</th>
                <th className="py-2.5 px-4">Current Assignments</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {data.faculty.map((f) => {
                const blocked = f.unavailableBlocks.length > 0;
                return (
                  <tr key={f.id} className={blocked ? 'bg-red-50/40' : 'hover:bg-gray-50'}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-gray-900">{f.name}</p>
                      <p className="text-xs text-gray-500">{f.designation}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-700">{f.subjects_qualified}</td>
                    <td className="py-3 px-4">
                      {f.freePeriods.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {f.freePeriods.map((w, i) => (
                            <StatusBadge key={i} variant="available" label={formatSlot(w.start_time, w.end_time)} />
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">None declared</span>
                      )}
                      {f.unavailableBlocks.map((b, i) => (
                        <div key={i} className="mt-1">
                          <StatusBadge
                            variant="unavailable"
                            label={`Unavailable ${formatSlot(b.start_time, b.end_time)} (${b.note || 'Disruption'})`}
                          />
                        </div>
                      ))}
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-700">
                      {f.assignments.length > 0 ? (
                        <ul className="space-y-0.5">
                          {f.assignments.map((a) => (
                            <li key={a.id}>
                              <span className="font-semibold">{formatSlot(a.start_time, a.end_time)}</span> &middot;{' '}
                              {a.class_name} {a.subject_name} ({a.room_name})
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-gray-400">No lectures currently assigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        variant={blocked ? 'unavailable' : 'available'}
                        label={blocked ? 'Disruption Active' : 'Active'}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Rooms & Labs Table */}
      <SectionCard
        title="Classrooms & Laboratories Availability"
        badge={`${data.rooms.length} ROOMS & LABS`}
        bodyClassName="p-0"
        rightSlot={<Building2 className="w-4 h-4 text-white/80" />}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                <th className="py-2.5 px-4">Room / Lab</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Declared Free Period</th>
                <th className="py-2.5 px-4">Current Usage</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {data.rooms.map((r) => {
                const blocked = r.unavailableBlocks.length > 0;
                return (
                  <tr key={r.id} className={blocked ? 'bg-red-50/40' : 'hover:bg-gray-50'}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-gray-900">{r.name}</p>
                      <p className="text-xs text-gray-500">
                        {r.building} &middot; Capacity {r.capacity}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        variant={r.type === 'laboratory' ? 'mustard' : 'scheduled'}
                        label={r.type === 'laboratory' ? 'Laboratory' : 'Classroom'}
                        showIcon={false}
                      />
                    </td>
                    <td className="py-3 px-4">
                      {r.freePeriods.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {r.freePeriods.map((w, i) => (
                            <StatusBadge key={i} variant="available" label={formatSlot(w.start_time, w.end_time)} />
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">None declared</span>
                      )}
                      {r.unavailableBlocks.map((b, i) => (
                        <div key={i} className="mt-1">
                          <StatusBadge
                            variant="unavailable"
                            label={`Unavailable ${formatSlot(b.start_time, b.end_time)} (${b.note || 'Disruption'})`}
                          />
                        </div>
                      ))}
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-700">
                      {r.assignments.length > 0 ? (
                        <ul className="space-y-0.5">
                          {r.assignments.map((a) => (
                            <li key={a.id}>
                              <span className="font-semibold">{formatSlot(a.start_time, a.end_time)}</span> &middot;{' '}
                              {a.class_name} {a.subject_name} ({a.faculty_short_name})
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-gray-400">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        variant={blocked ? 'unavailable' : 'available'}
                        label={blocked ? 'Unavailable' : 'Operational'}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
