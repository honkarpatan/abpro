/**
 * Categorized Android widget catalog for the ABP `+` palette.
 */
import { generateUniqueId } from './XmlAstMutator.js';

export const WIDGET_CATEGORIES = [
    {
        name: 'Text & Input',
        items: [
            { label: 'TextView', tag: 'TextView', prefix: 'text', template: (id) => `<TextView\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content"\n    android:text="TextView" />` },
            { label: 'EditText', tag: 'EditText', prefix: 'edit', template: (id) => `<EditText\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content"\n    android:hint="Enter text" />` },
            { label: 'TextInputLayout', tag: 'com.google.android.material.textfield.TextInputLayout', prefix: 'input_layout', template: (id) => `<com.google.android.material.textfield.TextInputLayout\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content"\n    android:hint="Label">\n    <com.google.android.material.textfield.TextInputEditText\n        android:layout_width="match_parent"\n        android:layout_height="wrap_content" />\n</com.google.android.material.textfield.TextInputLayout>` },
        ],
    },
    {
        name: 'Buttons & Controls',
        items: [
            { label: 'Button', tag: 'Button', prefix: 'btn', template: (id) => `<Button\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content"\n    android:text="Button" />` },
            { label: 'CheckBox', tag: 'CheckBox', prefix: 'check', template: (id) => `<CheckBox\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content"\n    android:text="CheckBox" />` },
            { label: 'Switch', tag: 'Switch', prefix: 'switch', template: (id) => `<Switch\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content"\n    android:text="Switch" />` },
            { label: 'SeekBar', tag: 'SeekBar', prefix: 'seek', template: (id) => `<SeekBar\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content"\n    android:progress="50" />` },
            { label: 'ProgressBar', tag: 'ProgressBar', prefix: 'progress', template: (id) => `<ProgressBar\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content" />` },
            { label: 'FAB', tag: 'com.google.android.material.floatingactionbutton.FloatingActionButton', prefix: 'fab', template: (id) => `<com.google.android.material.floatingactionbutton.FloatingActionButton\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content" />` },
            { label: 'Chip', tag: 'com.google.android.material.chip.Chip', prefix: 'chip', template: (id) => `<com.google.android.material.chip.Chip\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content"\n    android:text="Chip" />` },
        ],
    },
    {
        name: 'Layouts',
        items: [
            { label: 'LinearLayout (V)', tag: 'LinearLayout', prefix: 'linear', template: (id) => `<LinearLayout\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content"\n    android:orientation="vertical"\n    android:padding="12dp" />` },
            { label: 'LinearLayout (H)', tag: 'LinearLayout', prefix: 'row', template: (id) => `<LinearLayout\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content"\n    android:orientation="horizontal"\n    android:padding="8dp" />` },
            { label: 'ConstraintLayout', tag: 'androidx.constraintlayout.widget.ConstraintLayout', prefix: 'constraint', template: (id) => `<androidx.constraintlayout.widget.ConstraintLayout\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content"\n    android:padding="8dp" />` },
            { label: 'FrameLayout', tag: 'FrameLayout', prefix: 'frame', template: (id) => `<FrameLayout\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content" />` },
            { label: 'RelativeLayout', tag: 'RelativeLayout', prefix: 'relative', template: (id) => `<RelativeLayout\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content" />` },
            { label: 'GridLayout', tag: 'GridLayout', prefix: 'grid', template: (id) => `<GridLayout\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content"\n    android:columnCount="2" />` },
            { label: 'ScrollView', tag: 'ScrollView', prefix: 'scroll', template: (id) => `<ScrollView\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="match_parent" />` },
        ],
    },
    {
        name: 'Containers & Media',
        items: [
            { label: 'MaterialCardView', tag: 'com.google.android.material.card.MaterialCardView', prefix: 'card', template: (id) => `<com.google.android.material.card.MaterialCardView\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content"\n    android:layout_margin="8dp"\n    app:cardCornerRadius="8dp"\n    app:cardElevation="2dp" />` },
            { label: 'ImageView', tag: 'ImageView', prefix: 'img', template: (id) => `<ImageView\n    android:id="@+id/${id}"\n    android:layout_width="48dp"\n    android:layout_height="48dp"\n    android:background="#E0E0E0" />` },
            { label: 'RecyclerView', tag: 'androidx.recyclerview.widget.RecyclerView', prefix: 'recycler', template: (id) => `<androidx.recyclerview.widget.RecyclerView\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="wrap_content" />` },
            { label: 'View', tag: 'View', prefix: 'view', template: (id) => `<View\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="1dp"\n    android:background="#CCCCCC" />` },
            { label: 'Space', tag: 'Space', prefix: 'space', template: (id) => `<Space\n    android:id="@+id/${id}"\n    android:layout_width="match_parent"\n    android:layout_height="16dp" />` },
        ],
    },
    {
        name: 'Helpers',
        items: [
            { label: 'Guideline (V)', tag: 'androidx.constraintlayout.widget.Guideline', prefix: 'guide_v', template: (id) => `<androidx.constraintlayout.widget.Guideline\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content"\n    android:orientation="vertical"\n    app:layout_constraintGuide_percent="0.5" />` },
            { label: 'Guideline (H)', tag: 'androidx.constraintlayout.widget.Guideline', prefix: 'guide_h', template: (id) => `<androidx.constraintlayout.widget.Guideline\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content"\n    android:orientation="horizontal"\n    app:layout_constraintGuide_percent="0.5" />` },
            { label: 'Barrier', tag: 'androidx.constraintlayout.widget.Barrier', prefix: 'barrier', template: (id) => `<androidx.constraintlayout.widget.Barrier\n    android:id="@+id/${id}"\n    android:layout_width="wrap_content"\n    android:layout_height="wrap_content"\n    app:barrierDirection="end" />` },
        ],
    },
];

export function buildWidgetSnippet(item, existingXml) {
    const id = generateUniqueId(existingXml, item.prefix);
    return { id, snippet: item.template(id) };
}
