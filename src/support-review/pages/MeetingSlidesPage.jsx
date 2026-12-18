import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useDashboard, getMeetingSlideExamples } from '../context/DashboardContext';

const EXAMPLES = getMeetingSlideExamples();

export default function MeetingSlidesPage() {
  const {
    meetingSlides,
    updateMeetingSlide,
    addMeetingSlide,
    removeMeetingSlide,
  } = useDashboard();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Additional Slides</h2>
          <p className="mt-1 text-sm text-slate-600">
            Add meeting update slides if needed. Changes save automatically in this browser. Filled slides are
            added after the report slides in the PPT, in the same design. Empty slides are skipped.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={addMeetingSlide}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#006B81] text-white text-xs sm:text-sm font-semibold hover:bg-[#005567]"
          >
            <Plus className="w-4 h-4" />
            Add slide
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        The grey text in the boxes is only an example. Use a blank line to start a new bullet point.
        Use <strong>Add slide</strong> for more slides; they go into the PPT in the order shown here.
      </div>

      {meetingSlides.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h3 className="text-base font-semibold text-slate-900">No Meeting Slides</h3>
          <p className="mt-1 text-sm text-slate-500">Use Add slide to add one.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {meetingSlides.map((slide, index) => {
            const example = EXAMPLES[index % EXAMPLES.length];
            return (
            <section
              key={slide.id}
              className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-800">Slide {index + 9}</h3>
                <button
                  type="button"
                  onClick={() => removeMeetingSlide(slide.id)}
                  aria-label={`Remove slide ${index + 9}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>

              <div>
                <label
                  htmlFor={`meeting-slide-title-${slide.id}`}
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  Slide title
                </label>
                <input
                  id={`meeting-slide-title-${slide.id}`}
                  type="text"
                  value={slide.title}
                  onChange={(event) => updateMeetingSlide(slide.id, { title: event.target.value })}
                  placeholder={`e.g. ${example.title}`}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#006B81] focus:outline-none focus:ring-2 focus:ring-[#006B81]/20"
                />
              </div>

              <div>
                <label
                  htmlFor={`meeting-slide-content-${slide.id}`}
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  Slide content
                </label>
                <textarea
                  id={`meeting-slide-content-${slide.id}`}
                  value={slide.content}
                  onChange={(event) => updateMeetingSlide(slide.id, { content: event.target.value })}
                  placeholder={`e.g. ${example.content}`}
                  rows={7}
                  className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:border-[#006B81] focus:outline-none focus:ring-2 focus:ring-[#006B81]/20"
                />
              </div>
            </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
