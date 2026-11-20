# DAF Trail HMI

Independent Weintek EasyBuilder Pro JavaScript objects, using the Polymer light
theme. Copy an object in EasyBuilder and edit its Config values for each instance.

| Folder | Contents |
| --- | --- |
| [Navigation](Navigation/README.md) | Navigation back pane and one reusable page button |
| [Content Objects](Content%20Objects/README.md) | Resizable page background with editable title |
| [Output Objects](Output%20Objects/README.md) | Equipment pane, on/off, force manual and speed controls |
| [Status Objects](Status%20Objects/README.md) | Boolean indicators with green, red or orange ON colour |

Navigation files have moved into `Navigation/`; their scripts and address bindings
are unchanged. Page requests use Local HMI LW-100 and active-page feedback uses
LW-9050. Configure PLC Control > Change Window at LW-100; reserve LW-101 for
that control's write-back.
