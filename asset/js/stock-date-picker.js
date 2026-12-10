'use strict';

window.createStockDatePickers = () => {
    function parseDateValue(value) {
      if (!value) return null;
      const [year, month, day] = value.split('-').map(Number);
      return new Date(year, month - 1, day, 12);
    }

    function formatDateValue(date) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }

    function formatCalendarDate(date) {
      return date.toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }

    function renderDatePicker(state) {
      const year = state.visibleMonth.getFullYear();
      const month = state.visibleMonth.getMonth();
      const selectedDate = parseDateValue(state.input.value);
      const selectedValue = selectedDate ? formatDateValue(selectedDate) : '';
      const todayValue = formatDateValue(new Date());
      state.display.textContent = selectedDate ? formatCalendarDate(selectedDate) : 'เลือกวันที่';
      state.display.classList.toggle('is-placeholder', !selectedDate);
      state.selectedLabel.textContent = selectedDate
        ? `เลือกแล้ว ${formatCalendarDate(selectedDate)}`
        : 'เลือกวันที่';
      state.yearToggle.setAttribute('aria-expanded', String(state.viewMode === 'years'));
      state.weekdays.hidden = state.viewMode === 'years';
      state.days.hidden = state.viewMode === 'years';
      state.years.hidden = state.viewMode !== 'years';
      state.previousButton.setAttribute('aria-label', state.viewMode === 'years' ? 'ช่วงปีก่อนหน้า' : 'เดือนก่อนหน้า');
      state.nextButton.setAttribute('aria-label', state.viewMode === 'years' ? 'ช่วงปีถัดไป' : 'เดือนถัดไป');

      if (state.viewMode === 'years') {
        const buddhistYear = year + 543;
        const firstBuddhistYear = Math.floor(buddhistYear / 10) * 10 - 1;
        state.monthLabel.textContent = `${firstBuddhistYear} – ${firstBuddhistYear + 11}`;
        const years = document.createDocumentFragment();
        for (let offset = 0; offset < 12; offset += 1) {
          const buddhistYearOption = firstBuddhistYear + offset;
          const yearOption = buddhistYearOption - 543;
          const yearButton = document.createElement('button');
          yearButton.type = 'button';
          yearButton.className = 'category-select-option stock-date-year';
          yearButton.dataset.yearValue = String(yearOption);
          yearButton.textContent = String(buddhistYearOption);
          yearButton.setAttribute('aria-selected', String(yearOption === year));
          yearButton.setAttribute('aria-pressed', String(yearOption === year));
          yearButton.tabIndex = yearOption === year ? 0 : -1;

          if (yearOption === year) yearButton.classList.add('is-current');
          if (offset === 0 || offset === 11) yearButton.classList.add('is-outside-decade');
          years.append(yearButton);
        }
        state.years.replaceChildren(years);
        return;
      }

      state.monthLabel.textContent = state.visibleMonth.toLocaleDateString('th-TH', {
        month: 'long',
        year: 'numeric',
      });
      const startOffset = new Date(year, month, 1).getDay();

      const days = document.createDocumentFragment();
      for (let index = 0; index < 42; index += 1) {
        const date = new Date(year, month, index - startOffset + 1, 12);
        const value = formatDateValue(date);
        const dayButton = document.createElement('button');
        dayButton.type = 'button';
        dayButton.className = 'stock-date-day';
        dayButton.dataset.dateValue = value;
        dayButton.textContent = String(date.getDate());
        dayButton.setAttribute('aria-label', formatCalendarDate(date));
        dayButton.setAttribute('aria-pressed', String(value === selectedValue));
        dayButton.tabIndex = value === selectedValue || (!selectedValue && value === todayValue) ? 0 : -1;

        if (date.getMonth() !== month) dayButton.classList.add('is-outside-month');
        if (value === todayValue) dayButton.classList.add('is-today');
        if (value === selectedValue) dayButton.classList.add('is-selected');
        days.append(dayButton);
      }
      state.days.replaceChildren(days);
    }

    function closeDatePicker(state, restoreFocus) {
      state.popover.hidden = true;
      state.trigger.classList.remove('is-open');
      state.trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus) state.trigger.focus();
    }

    function selectDate(state, date) {
      state.input.value = formatDateValue(date);
      state.visibleMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      state.viewMode = 'days';
      renderDatePicker(state);
      closeDatePicker(state, true);
      state.input.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function selectCalendarYear(state, year) {
      state.visibleMonth = new Date(year, state.visibleMonth.getMonth(), 1);
      state.viewMode = 'days';
      renderDatePicker(state);
      state.yearToggle.focus();
    }

    const datePickerStates = [...document.querySelectorAll('[data-date-picker]')].map((picker) => {
      const input = picker.querySelector('input[type="date"]');
      const trigger = picker.querySelector('.stock-date-trigger');
      const popover = picker.querySelector('[data-date-popover]');
      const state = {
        picker,
        input,
        trigger,
        popover,
        display: picker.querySelector('[data-date-display]'),
        monthLabel: picker.querySelector('[data-month-label]'),
        yearToggle: picker.querySelector('[data-toggle-years]'),
        days: picker.querySelector('[data-date-days]'),
        weekdays: picker.querySelector('.stock-date-weekdays'),
        years: picker.querySelector('[data-date-years]'),
        previousButton: picker.querySelector('[data-month-shift="-1"]'),
        nextButton: picker.querySelector('[data-month-shift="1"]'),
        selectedLabel: picker.querySelector('[data-selected-date-label]'),
        viewMode: 'days',
        visibleMonth: (() => {
          const value = parseDateValue(input.value) || new Date();
          return new Date(value.getFullYear(), value.getMonth(), 1);
        })(),
      };

      renderDatePicker(state);
      trigger.addEventListener('click', () => {
        if (!popover.hidden) {
          closeDatePicker(state, false);
          return;
        }
        datePickerStates.forEach((otherState) => closeDatePicker(otherState, false));
        const value = parseDateValue(input.value) || new Date();
        state.visibleMonth = new Date(value.getFullYear(), value.getMonth(), 1);
        state.viewMode = 'days';
        renderDatePicker(state);
        popover.hidden = false;
        trigger.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        const focusValue = input.value || formatDateValue(new Date());
        state.days.querySelector(`[data-date-value="${focusValue}"]`)?.focus();
      });

      state.yearToggle.addEventListener('click', () => {
        state.viewMode = state.viewMode === 'years' ? 'days' : 'years';
        renderDatePicker(state);
        if (state.viewMode === 'years') {
          state.years.querySelector('[aria-pressed="true"]')?.focus();
          return;
        }
        const focusValue = input.value || formatDateValue(new Date());
        state.days.querySelector(`[data-date-value="${focusValue}"]`)?.focus();
      });

      picker.querySelectorAll('[data-month-shift]').forEach((button) => {
        button.addEventListener('click', () => {
          const shift = Number(button.dataset.monthShift);
          const yearShift = state.viewMode === 'years' ? shift * 10 : 0;
          state.visibleMonth = new Date(
            state.visibleMonth.getFullYear() + yearShift,
            state.visibleMonth.getMonth() + (state.viewMode === 'years' ? 0 : shift),
            1,
          );
          renderDatePicker(state);
        });
      });
      picker.querySelector('[data-select-today]').addEventListener('click', () => {
        selectDate(state, new Date());
      });
      picker.querySelector('[data-clear-date]')?.addEventListener('click', () => {
        input.value = '';
        state.viewMode = 'days';
        renderDatePicker(state);
        closeDatePicker(state, true);
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      state.days.addEventListener('click', (event) => {
        const dayButton = event.target.closest('[data-date-value]');
        if (dayButton) selectDate(state, parseDateValue(dayButton.dataset.dateValue));
      });
      state.years.addEventListener('click', (event) => {
        const yearButton = event.target.closest('[data-year-value]');
        if (yearButton) selectCalendarYear(state, Number(yearButton.dataset.yearValue));
      });
      popover.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeDatePicker(state, true);
          return;
        }
        const yearButton = event.target.closest('[data-year-value]');
        if (state.viewMode === 'years' && yearButton) {
          const year = Number(yearButton.dataset.yearValue);
          const yearOffsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
          if (Object.prototype.hasOwnProperty.call(yearOffsets, event.key)) {
            event.preventDefault();
            const nextYear = year + yearOffsets[event.key];
            state.visibleMonth = new Date(nextYear, state.visibleMonth.getMonth(), 1);
            renderDatePicker(state);
            state.years.querySelector(`[data-year-value="${nextYear}"]`)?.focus();
          }
          return;
        }
        const dayButton = event.target.closest('[data-date-value]');
        if (!dayButton) return;

        const date = parseDateValue(dayButton.dataset.dateValue);
        let nextDate = null;
        const dayOffsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        if (Object.prototype.hasOwnProperty.call(dayOffsets, event.key)) {
          nextDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() + dayOffsets[event.key], 12);
        } else if (event.key === 'Home' || event.key === 'End') {
          const offset = event.key === 'Home' ? -date.getDay() : 6 - date.getDay();
          nextDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 12);
        }
        if (!nextDate) return;

        event.preventDefault();
        state.visibleMonth = new Date(nextDate.getFullYear(), nextDate.getMonth(), 1);
        renderDatePicker(state);
        state.days.querySelector(`[data-date-value="${formatDateValue(nextDate)}"]`)?.focus();
      });
      return state;
    });

    document.addEventListener('click', (event) => {
      datePickerStates.forEach((state) => {
        if (!state.picker.contains(event.target)) closeDatePicker(state, false);
      });
    });


    return {
      refresh() {
        datePickerStates.forEach((state) => {
          closeDatePicker(state, false);
          renderDatePicker(state);
        });
      },
    };
};
